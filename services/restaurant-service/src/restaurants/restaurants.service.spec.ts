import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { Restaurant } from './entities/restaurant.entity';
import { MenuCategory } from './entities/menu-category.entity';
import { MenuItem } from './entities/menu-item.entity';
import { RestaurantReview } from './entities/restaurant-review.entity';
import { KafkaService } from '../shared/kafka/kafka.service';
import { RedisService } from '../shared/redis/redis.service';
import { SearchService } from '../search/search.service';
import { Logger } from '../shared/logger/logger.service';

// ─── Mock repositories ────────────────────────────────────────────────────────

const mockRestaurantRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
};

const mockCategoryRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
};

const mockMenuItemRepo = {
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
};

const mockReviewRepo = {
  findOne: jest.fn(),
  findAndCount: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  createQueryBuilder: jest.fn(() => ({
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue({ avg: '4.5', count: '10' }),
  })),
};

const mockDataSource = {
  transaction: jest.fn(),
};

const mockKafkaService = {
  publish: jest.fn().mockResolvedValue(undefined),
};

const mockRedisService = {
  getJson: jest.fn().mockResolvedValue(null),
  setJson: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(1),
};

const mockSearchService = {
  indexRestaurant: jest.fn().mockResolvedValue(undefined),
  searchRestaurants: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 20, pages: 0 }),
  deleteRestaurant: jest.fn().mockResolvedValue(undefined),
  updateRating: jest.fn().mockResolvedValue(undefined),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockOwner = 'owner-uuid-1';
const mockRestaurant: Partial<Restaurant> = {
  id: 'restaurant-uuid-1',
  ownerId: mockOwner,
  name: 'The Spice Garden',
  slug: 'the-spice-garden',
  isActive: true,
  isOpen: true,
  isVeg: false,
  averageRating: 4.5,
  totalReviews: 10,
  updatedAt: new Date(),
};

// ─── Test Suite ──────────────────────────────────────────────────────────────

describe('RestaurantsService', () => {
  let service: RestaurantsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestaurantsService,
        { provide: getRepositoryToken(Restaurant), useValue: mockRestaurantRepo },
        { provide: getRepositoryToken(MenuCategory), useValue: mockCategoryRepo },
        { provide: getRepositoryToken(MenuItem), useValue: mockMenuItemRepo },
        { provide: getRepositoryToken(RestaurantReview), useValue: mockReviewRepo },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: SearchService, useValue: mockSearchService },
        { provide: Logger, useValue: mockLogger },
        { provide: getDataSourceToken(), useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<RestaurantsService>(RestaurantsService);
    jest.clearAllMocks();
  });

  // ─── createRestaurant ─────────────────────────────────────────────────────

  describe('createRestaurant', () => {
    const dto = {
      name: 'New Restaurant',
      addressLine1: '1 Test St',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      latitude: 12.97,
      longitude: 77.59,
    };

    it('should create a restaurant and publish event', async () => {
      mockRestaurantRepo.findOne.mockResolvedValue(null); // slug not taken
      mockRestaurantRepo.create.mockReturnValue({ ...dto, id: 'new-id', slug: 'new-restaurant' });
      mockRestaurantRepo.save.mockResolvedValue({ ...dto, id: 'new-id', slug: 'new-restaurant', updatedAt: new Date() });

      const result = await service.createRestaurant(mockOwner, dto);

      expect(result.id).toBe('new-id');
      expect(mockSearchService.indexRestaurant).toHaveBeenCalled();
      expect(mockKafkaService.publish).toHaveBeenCalledWith(
        'restaurant.created',
        expect.objectContaining({ ownerId: mockOwner }),
        expect.any(String),
      );
    });
  });

  // ─── findBySlug ───────────────────────────────────────────────────────────

  describe('findBySlug', () => {
    it('should return cached restaurant', async () => {
      mockRedisService.getJson.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-spice-garden');
      expect(result).toEqual(mockRestaurant);
      expect(mockRestaurantRepo.findOne).not.toHaveBeenCalled();
    });

    it('should fetch from DB and cache if not cached', async () => {
      mockRedisService.getJson.mockResolvedValue(null);
      mockRestaurantRepo.findOne.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-spice-garden');
      expect(result).toEqual(mockRestaurant);
      expect(mockRedisService.setJson).toHaveBeenCalled();
    });

    it('should throw NotFoundException if not found', async () => {
      mockRedisService.getJson.mockResolvedValue(null);
      mockRestaurantRepo.findOne.mockResolvedValue(null);

      await expect(service.findBySlug('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── updateRestaurant ─────────────────────────────────────────────────────

  describe('updateRestaurant', () => {
    it('should update restaurant for owner', async () => {
      mockRestaurantRepo.findOne.mockResolvedValue({ ...mockRestaurant });
      mockRestaurantRepo.save.mockResolvedValue({ ...mockRestaurant, name: 'Updated Name', updatedAt: new Date() });

      const result = await service.updateRestaurant(
        'restaurant-uuid-1',
        mockOwner,
        'RESTAURANT_OWNER',
        { name: 'Updated Name' },
      );

      expect(result.name).toBe('Updated Name');
      expect(mockSearchService.indexRestaurant).toHaveBeenCalled();
      expect(mockRedisService.del).toHaveBeenCalled();
    });

    it('should throw ForbiddenException for wrong owner', async () => {
      mockRestaurantRepo.findOne.mockResolvedValue({ ...mockRestaurant });

      await expect(
        service.updateRestaurant('restaurant-uuid-1', 'other-owner', 'RESTAURANT_OWNER', {}),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow admin to update any restaurant', async () => {
      mockRestaurantRepo.findOne.mockResolvedValue({ ...mockRestaurant });
      mockRestaurantRepo.save.mockResolvedValue({ ...mockRestaurant, updatedAt: new Date() });

      await expect(
        service.updateRestaurant('restaurant-uuid-1', 'admin-uuid', 'ADMIN', {}),
      ).resolves.not.toThrow();
    });
  });

  // ─── createReview ─────────────────────────────────────────────────────────

  describe('createReview', () => {
    const dto = { rating: 5, comment: 'Amazing food!' };

    it('should create a review and update rating', async () => {
      // findById call
      mockRedisService.getJson.mockResolvedValue(null);
      mockRestaurantRepo.findOne.mockResolvedValue(mockRestaurant);
      mockReviewRepo.findOne.mockResolvedValue(null); // No existing review
      mockReviewRepo.create.mockReturnValue({ id: 'review-uuid', ...dto, restaurantId: 'restaurant-uuid-1' });
      mockReviewRepo.save.mockResolvedValue({ id: 'review-uuid', ...dto, restaurantId: 'restaurant-uuid-1' });
      mockRestaurantRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.createReview('restaurant-uuid-1', 'customer-uuid', 'order-uuid', dto);

      expect(result.rating).toBe(5);
      expect(mockKafkaService.publish).toHaveBeenCalledWith(
        'review.created',
        expect.objectContaining({ rating: 5 }),
        'restaurant-uuid-1',
      );
      expect(mockSearchService.updateRating).toHaveBeenCalled();
    });

    it('should throw ConflictException for duplicate order review', async () => {
      mockRedisService.getJson.mockResolvedValue(mockRestaurant);
      mockReviewRepo.findOne.mockResolvedValue({ id: 'existing-review' });

      await expect(
        service.createReview('restaurant-uuid-1', 'customer-uuid', 'order-uuid', dto),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── createMenuItem ───────────────────────────────────────────────────────

  describe('createMenuItem', () => {
    it('should create menu item and invalidate cache', async () => {
      mockRestaurantRepo.findOne.mockResolvedValue(mockRestaurant);
      mockMenuItemRepo.create.mockReturnValue({ id: 'item-uuid', name: 'New Dish', price: 199.0 });
      mockMenuItemRepo.save.mockResolvedValue({ id: 'item-uuid', name: 'New Dish', price: 199.0 });

      const result = await service.createMenuItem(
        'restaurant-uuid-1',
        mockOwner,
        { name: 'New Dish', price: 199.0 },
      );

      expect(result.name).toBe('New Dish');
      expect(mockRedisService.del).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if not the owner', async () => {
      mockRestaurantRepo.findOne.mockResolvedValue(mockRestaurant);

      await expect(
        service.createMenuItem('restaurant-uuid-1', 'wrong-owner', { name: 'X', price: 100 }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── findAll (search) ─────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should delegate to SearchService', async () => {
      await service.findAll({ q: 'biryani', page: 1, limit: 10 });
      expect(mockSearchService.searchRestaurants).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'biryani' }),
      );
    });
  });
});
