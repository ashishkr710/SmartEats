import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { UserAuth } from './entities/user-auth.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { Logger } from '../shared/logger/logger.service';
import { RedisService } from '../shared/redis/redis.service';
import { KafkaService } from '../shared/kafka/kafka.service';

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockUserRepository = {
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
};

const mockRefreshTokenRepository = {
  findOne: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
};

const mockPasswordResetRepository = {
  findOne: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
};

const mockJwtService = {
  sign: jest.fn(),
  verify: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string) => {
    const config: Record<string, unknown> = {
      'app.bcryptRounds': 4, // Low rounds for test speed
      'jwt.accessSecret': 'test-access-secret-min-32-chars-pad',
      'jwt.refreshSecret': 'test-refresh-secret-min-32-chars-pad',
      'jwt.accessTtl': 900,
      'jwt.refreshTtl': 604800,
    };
    return config[key];
  }),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockRedisService = {
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
};

const mockKafkaService = {
  publish: jest.fn().mockResolvedValue(undefined),
};

// ─── Test Suite ──────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;
  let userRepository: jest.Mocked<Repository<UserAuth>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(UserAuth),
          useValue: mockUserRepository,
        },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: mockRefreshTokenRepository,
        },
        {
          provide: getRepositoryToken(PasswordResetToken),
          useValue: mockPasswordResetRepository,
        },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: Logger, useValue: mockLogger },
        { provide: RedisService, useValue: mockRedisService },
        { provide: KafkaService, useValue: mockKafkaService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userRepository = module.get(getRepositoryToken(UserAuth));

    // Reset all mocks before each test
    jest.clearAllMocks();
  });

  describe('register', () => {
    const registerDto = {
      email: 'test@example.com',
      password: 'SecurePass@123',
      firstName: 'John',
      lastName: 'Doe',
    };

    it('should register a new user and return auth response', async () => {
      const savedUser: Partial<UserAuth> = {
        id: 'uuid-123',
        email: registerDto.email,
        role: 'CUSTOMER',
      };

      mockUserRepository.findOne.mockResolvedValue(null); // Email not taken
      mockUserRepository.create.mockReturnValue(savedUser as UserAuth);
      mockUserRepository.save.mockResolvedValue(savedUser as UserAuth);
      mockRefreshTokenRepository.save.mockResolvedValue({});
      mockJwtService.sign.mockReturnValue('mock-token');

      const result = await service.register(registerDto);

      expect(result).toMatchObject({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        user: {
          id: 'uuid-123',
          email: registerDto.email,
        },
      });

      expect(mockKafkaService.publish).toHaveBeenCalledWith(
        'user.created',
        expect.objectContaining({ email: registerDto.email }),
      );
    });

    it('should throw ConflictException if email already exists', async () => {
      mockUserRepository.findOne.mockResolvedValue({ id: 'existing-user' });

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
      expect(mockUserRepository.save).not.toHaveBeenCalled();
    });

    it('should hash the password before saving', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);
      mockUserRepository.create.mockImplementation((data) => data as UserAuth);
      mockUserRepository.save.mockImplementation(async (u) => ({ ...u, id: 'new-id' } as UserAuth));
      mockRefreshTokenRepository.save.mockResolvedValue({});
      mockJwtService.sign.mockReturnValue('token');

      await service.register(registerDto);

      const createCall = mockUserRepository.create.mock.calls[0]?.[0] as Partial<UserAuth>;
      expect(createCall?.passwordHash).toBeDefined();
      expect(createCall?.passwordHash).not.toBe(registerDto.password);

      const isHashed = await bcrypt.compare(registerDto.password, createCall?.passwordHash ?? '');
      expect(isHashed).toBe(true);
    });

    it('should normalize email to lowercase', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);
      mockUserRepository.create.mockImplementation((data) => data as UserAuth);
      mockUserRepository.save.mockResolvedValue({ id: 'id', email: 'test@example.com', role: 'CUSTOMER' } as UserAuth);
      mockRefreshTokenRepository.save.mockResolvedValue({});
      mockJwtService.sign.mockReturnValue('token');

      await service.register({ ...registerDto, email: 'TEST@EXAMPLE.COM' });

      const createCall = mockUserRepository.create.mock.calls[0]?.[0] as Partial<UserAuth>;
      expect(createCall?.email).toBe('test@example.com');
    });
  });

  describe('login', () => {
    it('should return auth tokens on valid credentials', async () => {
      const hashedPassword = await bcrypt.hash('SecurePass@123', 4);
      const user: Partial<UserAuth> = {
        id: 'user-id',
        email: 'test@example.com',
        passwordHash: hashedPassword,
        role: 'CUSTOMER',
        isActive: true,
      };

      mockUserRepository.findOne.mockResolvedValue(user as UserAuth);
      mockRefreshTokenRepository.save.mockResolvedValue({});
      mockJwtService.sign.mockReturnValue('mock-token');

      const result = await service.login({
        email: 'test@example.com',
        password: 'SecurePass@123',
      });

      expect(result.accessToken).toBeDefined();
      expect(result.user.email).toBe('test@example.com');
    });

    it('should throw UnauthorizedException on wrong password', async () => {
      const hashedPassword = await bcrypt.hash('correct-password', 4);
      mockUserRepository.findOne.mockResolvedValue({
        id: 'user-id',
        passwordHash: hashedPassword,
        isActive: true,
      } as UserAuth);

      await expect(
        service.login({ email: 'test@example.com', password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user not found', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      await expect(
        service.login({ email: 'notfound@example.com', password: 'any' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('should revoke all tokens when no refreshToken provided', async () => {
      mockRefreshTokenRepository.update.mockResolvedValue({ affected: 3 });

      await service.logout('user-id');

      expect(mockRefreshTokenRepository.update).toHaveBeenCalledWith(
        { userId: 'user-id', isRevoked: false },
        { isRevoked: true },
      );
    });

    it('should revoke specific token when refreshToken provided', async () => {
      mockRefreshTokenRepository.update.mockResolvedValue({ affected: 1 });

      await service.logout('user-id', 'some-refresh-token');

      expect(mockRefreshTokenRepository.update).toHaveBeenCalledWith(
        { tokenHash: expect.any(String) },
        { isRevoked: true },
      );
    });
  });

  describe('forgotPassword', () => {
    it('should silently succeed when email not found (prevent enumeration)', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      // Should NOT throw
      await expect(service.forgotPassword('unknown@example.com')).resolves.toBeUndefined();
      expect(mockKafkaService.publish).not.toHaveBeenCalled();
    });

    it('should generate OTP and publish notification event', async () => {
      mockUserRepository.findOne.mockResolvedValue({ id: 'user-id', email: 'test@example.com' });
      mockPasswordResetRepository.delete.mockResolvedValue({});
      mockPasswordResetRepository.save.mockResolvedValue({});

      await service.forgotPassword('test@example.com');

      expect(mockKafkaService.publish).toHaveBeenCalledWith(
        'notification.requested',
        expect.objectContaining({
          template: 'forgot-password',
          channels: ['EMAIL'],
        }),
      );
    });
  });

  describe('verifyToken', () => {
    it('should return payload on valid token', async () => {
      const payload = { sub: 'user-id', email: 'test@example.com', role: 'CUSTOMER' };
      mockJwtService.verify.mockReturnValue(payload);

      const result = await service.verifyToken('valid-token');
      expect(result).toEqual(payload);
    });

    it('should throw UnauthorizedException on invalid token', async () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      await expect(service.verifyToken('bad-token')).rejects.toThrow(UnauthorizedException);
    });
  });
});
