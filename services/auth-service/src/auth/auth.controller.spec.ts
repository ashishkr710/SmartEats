import { Test, type TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import type { RegisterDto } from './dto/register.dto';
import type { LoginDto } from './dto/login.dto';
import type { AuthResponse } from './interfaces/auth-response.interface';
import type { JwtPayload } from './interfaces/jwt-payload.interface';

// ─── Mock AuthService ─────────────────────────────────────────────────────────

const mockAuthResponse: AuthResponse = {
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  user: {
    id: 'user-uuid',
    email: 'test@example.com',
    role: 'CUSTOMER',
  },
};

const mockAuthService = {
  register: jest.fn().mockResolvedValue(mockAuthResponse),
  login: jest.fn().mockResolvedValue(mockAuthResponse),
  refreshToken: jest.fn().mockResolvedValue(mockAuthResponse),
  logout: jest.fn().mockResolvedValue(undefined),
  forgotPassword: jest.fn().mockResolvedValue(undefined),
  resetPassword: jest.fn().mockResolvedValue(undefined),
  verifyToken: jest.fn().mockResolvedValue({ sub: 'user-uuid' }),
};

// ─── Test Suite ──────────────────────────────────────────────────────────────

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should call authService.register and return result', async () => {
      const dto: RegisterDto = {
        email: 'test@example.com',
        password: 'SecurePass@123',
        firstName: 'John',
        lastName: 'Doe',
      };

      const result = await controller.register(dto);

      expect(mockAuthService.register).toHaveBeenCalledWith(dto);
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe('login', () => {
    it('should call authService.login and return tokens', async () => {
      const dto: LoginDto = { email: 'test@example.com', password: 'pass' };

      const result = await controller.login(dto);

      expect(mockAuthService.login).toHaveBeenCalledWith(dto);
      expect(result.accessToken).toBeDefined();
    });
  });

  describe('refresh', () => {
    it('should call authService.refreshToken', async () => {
      const result = await controller.refresh({ refreshToken: 'old-token' });

      expect(mockAuthService.refreshToken).toHaveBeenCalledWith('old-token');
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe('logout', () => {
    it('should call authService.logout with user id', async () => {
      const user: JwtPayload = {
        sub: 'user-uuid',
        email: 'test@example.com',
        role: 'CUSTOMER',
        jti: 'jti-123',
        family: 'family-123',
      };

      await controller.logout(user, 'refresh-token');

      expect(mockAuthService.logout).toHaveBeenCalledWith('user-uuid', 'refresh-token');
    });
  });

  describe('forgotPassword', () => {
    it('should always return success message regardless of email existence', async () => {
      const result = await controller.forgotPassword({ email: 'any@example.com' });

      expect(result.message).toContain('OTP');
      expect(mockAuthService.forgotPassword).toHaveBeenCalledWith('any@example.com');
    });
  });

  describe('getMe', () => {
    it('should return the current user payload', () => {
      const user: JwtPayload = {
        sub: 'user-uuid',
        email: 'test@example.com',
        role: 'CUSTOMER',
        jti: 'jti-123',
        family: 'family-123',
      };

      const result = controller.getMe(user);
      expect(result).toEqual(user);
    });
  });
});
