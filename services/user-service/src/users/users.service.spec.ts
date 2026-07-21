import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import {
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { UserProfile } from './entities/user-profile.entity';
import { CustomerProfile } from './entities/customer-profile.entity';
import { DeliveryAddress } from './entities/delivery-address.entity';
import { FavoriteRestaurant } from './entities/favorite-restaurant.entity';
import { AiTasteProfile } from './entities/ai-taste-profile.entity';
import { DriverProfile } from './entities/driver-profile.entity';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockUserProfileRepo = {
  findOne: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
};

const mockCustomerProfileRepo = {
  findOne: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
};

const mockAddressRepo = {
  find: jest.fn(),
  findOne: jest.fn(),
  count: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
};

const mockFavoriteRepo = {
  find: jest.fn(),
  findOne: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
  remove: jest.fn(),
};

const mockAiProfileRepo = {
  findOne: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
};

const mockDriverProfileRepo = {
  findOne: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
};

const mockDataSource = {
  transaction: jest.fn(async (fn: (manager: unknown) => Promise<void>) => {
    const manager = {
      create: jest.fn((entity, data) => data),
      save: jest.fn(async (_entity, data) => data),
    };
    await fn(manager);
  }),
};

const mockKafkaService = {
  publish: jest.fn().mockResolvedValue(undefined),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

// ─── Test Fixtures ────────────────────────────────────────────────────────────

const mockUserProfile: Partial<UserProfile> = {
  id: 'user-uuid-1',
  email: 'test@example.com',
  firstName: 'John',
  lastName: 'Doe',
  role: 'CUSTOMER',
  isActive: true,
  notificationPreferences: {
    email: true,
    sms: true,
    push: true,
    orderUpdates: true,
    promotions: false,
    newsletters: false,
  },
};

// ─── Test Suite ──────────────────────────────────────────────────────────────

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(UserProfile), useValue: mockUserProfileRepo },
        { provide: getRepositoryToken(CustomerProfile), useValue: mockCustomerProfileRepo },
        { provide: getRepositoryToken(DeliveryAddress), useValue: mockAddressRepo },
        { provide: getRepositoryToken(FavoriteRestaurant), useValue: mockFavoriteRepo },
        { provide: getRepositoryToken(AiTasteProfile), useValue: mockAiProfileRepo },
        { provide: getRepositoryToken(DriverProfile), useValue: mockDriverProfileRepo },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: Logger, useValue: mockLogger },
        { provide: getDataSourceToken(), useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    jest.clearAllMocks();
  });

  // ─── createProfileFromEvent ──────────────────────────────────────────────

  describe('createProfileFromEvent', () => {
    const data = {
      id: 'new-user-uuid',
      email: 'new@example.com',
      role: 'CUSTOMER',
      firstName: 'New',
      lastName: 'User',
    };

    it('should create profile for new customer', async () => {
      mockUserProfileRepo.findOne.mockResolvedValue(null);

      await service.createProfileFromEvent(data);

      expect(mockDataSource.transaction).toHaveBeenCalled();
    });

    it('should skip if profile already exists', async () => {
      mockUserProfileRepo.findOne.mockResolvedValue({ id: data.id });

      await service.createProfileFromEvent(data);

      expect(mockDataSource.transaction).not.toHaveBeenCalled();
      expect(mockLogger.warn).toHaveBeenCalled();
    });
  });

  // ─── getMyProfile ────────────────────────────────────────────────────────

  describe('getMyProfile', () => {
    it('should return profile when user exists', async () => {
      mockUserProfileRepo.findOne.mockResolvedValue(mockUserProfile);

      const result = await service.getMyProfile('user-uuid-1');
      expect(result).toEqual(mockUserProfile);
    });

    it('should throw NotFoundException when user does not exist', async () => {
      mockUserProfileRepo.findOne.mockResolvedValue(null);

      await expect(service.getMyProfile('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── updateMyProfile ─────────────────────────────────────────────────────

  describe('updateMyProfile', () => {
    it('should update profile and publish user.updated event', async () => {
      mockUserProfileRepo.findOne.mockResolvedValue({ ...mockUserProfile });
      mockUserProfileRepo.save.mockImplementation(async (u) => u);

      const result = await service.updateMyProfile('user-uuid-1', {
        firstName: 'Updated',
      });

      expect(result.firstName).toBe('Updated');
      expect(mockKafkaService.publish).toHaveBeenCalledWith(
        'user.updated',
        expect.objectContaining({ userId: 'user-uuid-1' }),
      );
    });

    it('should merge notification preferences correctly', async () => {
      mockUserProfileRepo.findOne.mockResolvedValue({ ...mockUserProfile });
      mockUserProfileRepo.save.mockImplementation(async (u) => u);

      const result = await service.updateMyProfile('user-uuid-1', {
        notificationPreferences: { promotions: true },
      });

      // Should keep existing prefs and only update promotions
      expect(result.notificationPreferences.email).toBe(true);
      expect(result.notificationPreferences.promotions).toBe(true);
    });
  });

  // ─── Addresses ───────────────────────────────────────────────────────────

  describe('addAddress', () => {
    it('should make first address the default automatically', async () => {
      mockAddressRepo.count.mockResolvedValue(0); // No existing addresses
      mockAddressRepo.create.mockImplementation((data) => data);
      mockAddressRepo.save.mockImplementation(async (a) => a);

      const dto = {
        line1: '42 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560034',
        latitude: 12.93,
        longitude: 77.62,
      };

      const result = await service.addAddress('user-uuid-1', dto);
      expect(result.isDefault).toBe(true);
    });

    it('should not override isDefault for non-first addresses', async () => {
      mockAddressRepo.count.mockResolvedValue(2); // Has existing addresses
      mockAddressRepo.create.mockImplementation((data) => data);
      mockAddressRepo.save.mockImplementation(async (a) => a);

      const dto = {
        line1: '99 New Street',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400001',
        latitude: 19.07,
        longitude: 72.87,
        isDefault: false,
      };

      const result = await service.addAddress('user-uuid-1', dto);
      expect(result.isDefault).toBe(false);
    });
  });

  describe('deleteAddress', () => {
    it('should throw NotFoundException if address not found', async () => {
      mockAddressRepo.findOne.mockResolvedValue(null);

      await expect(
        service.deleteAddress('user-uuid-1', 'nonexistent-address'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── Favorites ───────────────────────────────────────────────────────────

  describe('addFavorite', () => {
    it('should add a favorite restaurant', async () => {
      mockFavoriteRepo.findOne.mockResolvedValue(null);
      mockFavoriteRepo.create.mockReturnValue({ customerId: 'user-uuid-1', restaurantId: 'rest-1' });
      mockFavoriteRepo.save.mockResolvedValue({ id: 'fav-1', customerId: 'user-uuid-1', restaurantId: 'rest-1' });

      const result = await service.addFavorite('user-uuid-1', 'rest-1');
      expect(result.restaurantId).toBe('rest-1');
    });

    it('should throw ConflictException if already favorited', async () => {
      mockFavoriteRepo.findOne.mockResolvedValue({ id: 'existing-fav' });

      await expect(
        service.addFavorite('user-uuid-1', 'rest-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── AI Taste Profile ─────────────────────────────────────────────────────

  describe('updateAiTasteProfile', () => {
    it('should update cuisine scores after an order', async () => {
      const existingProfile: Partial<AiTasteProfile> = {
        customerId: 'user-uuid-1',
        cuisineScores: { INDIAN: 0.5 },
        cuisineOrderCounts: { INDIAN: 5 },
        topDishes: [],
        totalOrdersAnalyzed: 5,
      };
      mockAiProfileRepo.findOne.mockResolvedValue(existingProfile);
      mockAiProfileRepo.save.mockImplementation(async (p) => p);

      await service.updateAiTasteProfile({
        customerId: 'user-uuid-1',
        cuisineType: 'CHINESE',
        dishIds: ['dish-1', 'dish-2'],
      });

      expect(mockAiProfileRepo.save).toHaveBeenCalled();
      const saved = mockAiProfileRepo.save.mock.calls[0][0];
      expect(saved.cuisineOrderCounts['CHINESE']).toBe(1);
      expect(saved.totalOrdersAnalyzed).toBe(6);
    });

    it('should silently skip if AI profile not found', async () => {
      mockAiProfileRepo.findOne.mockResolvedValue(null);

      await expect(
        service.updateAiTasteProfile({
          customerId: 'unknown',
          cuisineType: 'INDIAN',
          dishIds: [],
        }),
      ).resolves.toBeUndefined();

      expect(mockLogger.warn).toHaveBeenCalled();
    });
  });

  // ─── Driver ───────────────────────────────────────────────────────────────

  describe('updateDriverStatus', () => {
    it('should update driver availability', async () => {
      const driverProfile: Partial<DriverProfile> = {
        id: 'driver-uuid',
        isAvailable: false,
        currentLat: null,
        currentLng: null,
      };

      mockDriverProfileRepo.findOne.mockResolvedValue(driverProfile);
      mockDriverProfileRepo.save.mockImplementation(async (p) => p);

      const result = await service.updateDriverStatus('driver-uuid', {
        isAvailable: true,
        currentLat: 12.93,
        currentLng: 77.62,
      });

      expect(result.isAvailable).toBe(true);
      expect(result.currentLat).toBe(12.93);
    });
  });
});
