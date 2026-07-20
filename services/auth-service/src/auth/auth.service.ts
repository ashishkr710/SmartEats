import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { type Repository, IsNull } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { UserAuth } from './entities/user-auth.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import type { RegisterDto } from './dto/register.dto';
import type { LoginDto } from './dto/login.dto';
import type { ResetPasswordDto } from './dto/reset-password.dto';
import type { JwtPayload } from './interfaces/jwt-payload.interface';
import type { AuthResponse } from './interfaces/auth-response.interface';
import { Logger } from '../shared/logger/logger.service';
import { RedisService } from '../shared/redis/redis.service';
import { KafkaService } from '../shared/kafka/kafka.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserAuth)
    private readonly userRepository: Repository<UserAuth>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(PasswordResetToken)
    private readonly passwordResetRepository: Repository<PasswordResetToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly logger: Logger,
    private readonly redisService: RedisService,
    private readonly kafkaService: KafkaService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    // Check for existing email
    const existingUser = await this.userRepository.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('An account with this email already exists.');
    }

    // Hash password
    const rounds = this.configService.get<number>('app.bcryptRounds') ?? 12;
    const passwordHash = await bcrypt.hash(dto.password, rounds);

    // Create user
    const user = this.userRepository.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      role: dto.role ?? 'CUSTOMER',
    });

    const savedUser = await this.userRepository.save(user);

    // Generate tokens
    const { accessToken, refreshToken } = await this.generateTokenPair(savedUser);

    // Publish user.created event to Kafka
    await this.kafkaService.publish('user.created', {
      userId: savedUser.id,
      email: savedUser.email,
      role: savedUser.role,
      firstName: dto.firstName,
      lastName: dto.lastName,
    });

    this.logger.log(`New user registered: ${savedUser.email} (${savedUser.role})`, 'AuthService');

    return {
      accessToken,
      refreshToken,
      user: {
        id: savedUser.id,
        email: savedUser.email,
        role: savedUser.role,
      },
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.userRepository.findOne({
      where: { email: dto.email.toLowerCase(), isActive: true },
    });

    if (!user) {
      // Constant time comparison to prevent timing attacks
      await bcrypt.compare(dto.password, '$2b$12$invalidHashForTimingAttackPrevention');
      throw new UnauthorizedException('Invalid email or password.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const { accessToken, refreshToken } = await this.generateTokenPair(user);

    this.logger.log(`User logged in: ${user.email}`, 'AuthService');

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }

  async refreshToken(token: string): Promise<AuthResponse> {
    let payload: JwtPayload;

    try {
      payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get<string>('jwt.refreshSecret') ?? '',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    // Find the refresh token in DB
    const tokenHash = await this.hashToken(token);
    const storedToken = await this.refreshTokenRepository.findOne({
      where: { tokenHash, isRevoked: false },
    });

    if (!storedToken) {
      // Potential refresh token reuse attack — revoke entire family
      await this.revokeTokenFamily(payload.family);
      throw new UnauthorizedException('Refresh token reuse detected. Please login again.');
    }

    // Revoke the used token (token rotation)
    await this.refreshTokenRepository.update(storedToken.id, { isRevoked: true });

    // Find user
    const user = await this.userRepository.findOne({
      where: { id: payload.sub, isActive: true },
    });

    if (!user) {
      throw new UnauthorizedException('User account is deactivated.');
    }

    // Issue new token pair (same family for rotation tracking)
    const { accessToken, refreshToken: newRefreshToken } = await this.generateTokenPair(
      user,
      payload.family,
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }

  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      const tokenHash = await this.hashToken(refreshToken);
      await this.refreshTokenRepository.update({ tokenHash }, { isRevoked: true });
    } else {
      // Revoke all refresh tokens for user
      await this.refreshTokenRepository.update({ userId, isRevoked: false }, { isRevoked: true });
    }

    this.logger.log(`User logged out: ${userId}`, 'AuthService');
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      // Silent failure to prevent email enumeration
      return;
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    // Save reset token (expires in 15 minutes)
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    // Delete any existing tokens for this user
    await this.passwordResetRepository.delete({ userId: user.id });

    await this.passwordResetRepository.save({
      userId: user.id,
      otpHash,
      expiresAt,
    });

    // Publish notification event to Kafka
    await this.kafkaService.publish('notification.requested', {
      recipientId: user.id,
      channels: ['EMAIL'],
      template: 'forgot-password',
      data: { email: user.email, otp },
      priority: 'HIGH',
    });

    this.logger.log(`Password reset OTP sent for: ${email}`, 'AuthService');
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) {
      throw new BadRequestException('Invalid reset request.');
    }

    const resetToken = await this.passwordResetRepository.findOne({
      where: { userId: user.id, usedAt: IsNull() },
    });

    if (!resetToken || resetToken.expiresAt < new Date()) {
      throw new BadRequestException('OTP has expired. Please request a new one.');
    }

    const isOtpValid = await bcrypt.compare(dto.otp, resetToken.otpHash);
    if (!isOtpValid) {
      throw new BadRequestException('Invalid OTP.');
    }

    // Update password
    const rounds = this.configService.get<number>('app.bcryptRounds') ?? 12;
    const passwordHash = await bcrypt.hash(dto.newPassword, rounds);
    await this.userRepository.update(user.id, { passwordHash });

    // Mark token as used
    await this.passwordResetRepository.update(resetToken.id, { usedAt: new Date() });

    // Revoke all refresh tokens (security measure)
    await this.refreshTokenRepository.update({ userId: user.id }, { isRevoked: true });

    this.logger.log(`Password reset for: ${user.email}`, 'AuthService');
  }

  async verifyToken(token: string): Promise<JwtPayload> {
    try {
      return this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get<string>('jwt.accessSecret') ?? '',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired token.');
    }
  }

  // ─── Private Helpers ────────────────────────────────────────────────────────

  private async generateTokenPair(
    user: UserAuth,
    family?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const tokenFamily = family ?? uuidv4();
    const jti = uuidv4();

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti,
      family: tokenFamily,
    };

    const accessTtl = this.configService.get<number>('jwt.accessTtl') ?? 900;
    const refreshTtl = this.configService.get<number>('jwt.refreshTtl') ?? 604800;

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwt.accessSecret') ?? '',
      expiresIn: accessTtl,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwt.refreshSecret') ?? '',
      expiresIn: refreshTtl,
    });

    // Store refresh token hash in DB
    const tokenHash = await this.hashToken(refreshToken);
    await this.refreshTokenRepository.save({
      userId: user.id,
      tokenHash,
      family: tokenFamily,
      expiresAt: new Date(Date.now() + refreshTtl * 1000),
    });

    return { accessToken, refreshToken };
  }

  private async hashToken(token: string): Promise<string> {
    // Use SHA-256 hash for storage (not bcrypt — we need exact match lookups)
    const crypto = await import('crypto');
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async revokeTokenFamily(family: string): Promise<void> {
    await this.refreshTokenRepository.update({ family }, { isRevoked: true });
    this.logger.warn(`Token family revoked due to reuse attack: ${family}`, 'AuthService');
  }
}
