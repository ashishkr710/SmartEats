import { Test, type TestingModule } from '@nestjs/testing';
import { UsersController, DriversController } from './users.controller';
import { UsersService } from './users.service';
import type { JwtPayload } from '../shared/interfaces/jwt-payload.interface';

const mockJwtUser: JwtPayload = {
  sub: 'user-uuid-1',
  email: 'test@example.com',
  role: 'CUSTOMER',
  jti: 'jti-123',
  family: 'family-123',
};

const mockAdminUser: JwtPayload = {
  sub: 'admin-uuid-1',
  email: 'admin@example.com',
  role: 'ADMIN',
  jti: 'jti-456',
  family: 'family-456',
};

const mockDriverUser: JwtPayload = {
  sub: 'driver-uuid-1',
  email: 'driver@example.com',
  role: 'DRIVER',
  jti: 'jti-789',
  family: 'family-789',
};

const mockUsersService = {
  getMyProfile: jest.fn().mockResolvedValue({ id: 'user-uuid-1', email: 'test@example.com' }),
  updateMyProfile: jest.fn().mockResolvedValue({ id: 'user-uuid-1', firstName: 'Updated' }),
  getProfileById: jest.fn().mockResolvedValue({ id: 'some-uuid' }),
  updateUserStatus: jest.fn().mockResolvedValue({ id: 'some-uuid', isActive: false }),
  getAddresses: jest.fn().mockResolvedValue([]),
  addAddress: jest.fn().mockResolvedValue({ id: 'addr-uuid' }),
  updateAddress: jest.fn().mockResolvedValue({ id: 'addr-uuid' }),
  deleteAddress: jest.fn().mockResolvedValue(undefined),
  getFavorites: jest.fn().mockResolvedValue([]),
  addFavorite: jest.fn().mockResolvedValue({ id: 'fav-uuid', restaurantId: 'rest-uuid' }),
  removeFavorite: jest.fn().mockResolvedValue(undefined),
  getAiTasteProfile: jest.fn().mockResolvedValue({ cuisineScores: {} }),
  getDriverStatus: jest.fn().mockResolvedValue({ isAvailable: false }),
  updateDriverStatus: jest.fn().mockResolvedValue({ isAvailable: true }),
  updateDriverProfile: jest.fn().mockResolvedValue({ vehicleType: 'BIKE' }),
};

describe('UsersController', () => {
  let controller: UsersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockUsersService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    jest.clearAllMocks();
  });

  describe('getMyProfile', () => {
    it('should return profile for current user', async () => {
      const result = await controller.getMyProfile(mockJwtUser);
      expect(mockUsersService.getMyProfile).toHaveBeenCalledWith('user-uuid-1');
      expect(result).toBeDefined();
    });
  });

  describe('updateMyProfile', () => {
    it('should update profile for current user', async () => {
      const result = await controller.updateMyProfile(mockJwtUser, { firstName: 'Updated' });
      expect(mockUsersService.updateMyProfile).toHaveBeenCalledWith('user-uuid-1', { firstName: 'Updated' });
      expect(result).toBeDefined();
    });
  });

  describe('getProfileById', () => {
    it('should return profile for admin request', async () => {
      const result = await controller.getProfileById('some-uuid');
      expect(mockUsersService.getProfileById).toHaveBeenCalledWith('some-uuid');
      expect(result).toBeDefined();
    });
  });

  describe('getAddresses', () => {
    it('should return addresses for current customer', async () => {
      const result = await controller.getAddresses(mockJwtUser);
      expect(mockUsersService.getAddresses).toHaveBeenCalledWith('user-uuid-1');
      expect(result).toEqual([]);
    });
  });

  describe('addAddress', () => {
    it('should add address for current customer', async () => {
      const dto = {
        line1: '42 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560034',
        latitude: 12.93,
        longitude: 77.62,
      };
      const result = await controller.addAddress(mockJwtUser, dto);
      expect(mockUsersService.addAddress).toHaveBeenCalledWith('user-uuid-1', dto);
      expect(result.id).toBe('addr-uuid');
    });
  });

  describe('addFavorite', () => {
    it('should add restaurant to favorites', async () => {
      const result = await controller.addFavorite(mockJwtUser, 'rest-uuid');
      expect(mockUsersService.addFavorite).toHaveBeenCalledWith('user-uuid-1', 'rest-uuid');
      expect(result.restaurantId).toBe('rest-uuid');
    });
  });

  describe('getAiProfile', () => {
    it('should return AI taste profile', async () => {
      const result = await controller.getAiProfile(mockJwtUser);
      expect(mockUsersService.getAiTasteProfile).toHaveBeenCalledWith('user-uuid-1');
      expect(result).toBeDefined();
    });
  });
});

describe('DriversController', () => {
  let controller: DriversController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DriversController],
      providers: [{ provide: UsersService, useValue: mockUsersService }],
    }).compile();

    controller = module.get<DriversController>(DriversController);
    jest.clearAllMocks();
  });

  describe('getDriverStatus', () => {
    it('should return driver status', async () => {
      const result = await controller.getDriverStatus(mockDriverUser);
      expect(mockUsersService.getDriverStatus).toHaveBeenCalledWith('driver-uuid-1');
      expect(result.isAvailable).toBe(false);
    });
  });

  describe('updateDriverStatus', () => {
    it('should update driver availability', async () => {
      const result = await controller.updateDriverStatus(mockDriverUser, { isAvailable: true });
      expect(mockUsersService.updateDriverStatus).toHaveBeenCalledWith('driver-uuid-1', { isAvailable: true });
      expect(result.isAvailable).toBe(true);
    });
  });
});
