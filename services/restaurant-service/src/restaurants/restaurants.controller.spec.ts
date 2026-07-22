import { Test, type TestingModule } from '@nestjs/testing';
import { RestaurantsController, MenuItemsController, ReviewsController } from './restaurants.controller';
import { RestaurantsService } from './restaurants.service';
import type { JwtPayload } from '../shared/interfaces/jwt-payload.interface';

const mockOwnerUser: JwtPayload = {
  sub: 'owner-uuid-1',
  email: 'owner@example.com',
  role: 'RESTAURANT_OWNER',
  jti: 'jti-111',
  family: 'fam-111',
};

const mockCustomerUser: JwtPayload = {
  sub: 'customer-uuid-1',
  email: 'customer@example.com',
  role: 'CUSTOMER',
  jti: 'jti-222',
  family: 'fam-222',
};

const mockAdminUser: JwtPayload = {
  sub: 'admin-uuid-1',
  email: 'admin@example.com',
  role: 'ADMIN',
  jti: 'jti-333',
  family: 'fam-333',
};

const mockRestaurantsService = {
  findAll: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 20, pages: 0 }),
  findBySlug: jest.fn().mockResolvedValue({ id: 'rest-uuid', name: 'Test' }),
  findNearby: jest.fn().mockResolvedValue([]),
  getMenu: jest.fn().mockResolvedValue([]),
  getReviews: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 10, pages: 0 }),
  createRestaurant: jest.fn().mockResolvedValue({ id: 'new-rest-uuid', name: 'New Restaurant' }),
  updateRestaurant: jest.fn().mockResolvedValue({ id: 'rest-uuid', name: 'Updated' }),
  toggleOpenStatus: jest.fn().mockResolvedValue({ id: 'rest-uuid', isOpen: false }),
  activateRestaurant: jest.fn().mockResolvedValue({ id: 'rest-uuid', isActive: true }),
  createCategory: jest.fn().mockResolvedValue({ id: 'cat-uuid', name: 'Starters' }),
  updateCategory: jest.fn().mockResolvedValue({ id: 'cat-uuid', name: 'Updated' }),
  createMenuItem: jest.fn().mockResolvedValue({ id: 'item-uuid', name: 'Biryani', price: 299 }),
  updateMenuItem: jest.fn().mockResolvedValue({ id: 'item-uuid', price: 249 }),
  updateStock: jest.fn().mockResolvedValue({ id: 'item-uuid', stockCount: 50 }),
  deleteMenuItem: jest.fn().mockResolvedValue(undefined),
  createReview: jest.fn().mockResolvedValue({ id: 'review-uuid', rating: 5 }),
  replyToReview: jest.fn().mockResolvedValue({ id: 'review-uuid', ownerReply: 'Thank you!' }),
};

describe('RestaurantsController', () => {
  let controller: RestaurantsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RestaurantsController],
      providers: [{ provide: RestaurantsService, useValue: mockRestaurantsService }],
    }).compile();

    controller = module.get<RestaurantsController>(RestaurantsController);
    jest.clearAllMocks();
  });

  describe('search', () => {
    it('should return paginated restaurants', async () => {
      const result = await controller.search({ q: 'biryani', page: 1, limit: 10 });
      expect(mockRestaurantsService.findAll).toHaveBeenCalled();
      expect(result.data).toEqual([]);
    });
  });

  describe('findBySlug', () => {
    it('should return restaurant by slug', async () => {
      const result = await controller.findBySlug('the-spice-garden');
      expect(mockRestaurantsService.findBySlug).toHaveBeenCalledWith('the-spice-garden');
      expect(result.name).toBe('Test');
    });
  });

  describe('findNearby', () => {
    it('should return nearby restaurants', async () => {
      const result = await controller.findNearby('12.97', '77.59', '5');
      expect(mockRestaurantsService.findNearby).toHaveBeenCalledWith(12.97, 77.59, 5);
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('getMenu', () => {
    it('should return menu for restaurant', async () => {
      const result = await controller.getMenu('rest-uuid');
      expect(mockRestaurantsService.getMenu).toHaveBeenCalledWith('rest-uuid');
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('createRestaurant', () => {
    it('should create restaurant for owner', async () => {
      const dto = {
        name: 'New Restaurant',
        addressLine1: '1 Test St',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        latitude: 12.97,
        longitude: 77.59,
      };

      const result = await controller.createRestaurant(mockOwnerUser, dto);
      expect(mockRestaurantsService.createRestaurant).toHaveBeenCalledWith('owner-uuid-1', dto);
      expect(result.id).toBe('new-rest-uuid');
    });
  });

  describe('toggleOpenStatus', () => {
    it('should toggle open status', async () => {
      const result = await controller.toggleOpenStatus(mockOwnerUser, 'rest-uuid');
      expect(mockRestaurantsService.toggleOpenStatus).toHaveBeenCalledWith('rest-uuid', 'owner-uuid-1');
      expect(result.isOpen).toBe(false);
    });
  });

  describe('activateRestaurant', () => {
    it('should activate restaurant (admin)', async () => {
      const result = await controller.activateRestaurant('rest-uuid');
      expect(mockRestaurantsService.activateRestaurant).toHaveBeenCalledWith('rest-uuid');
      expect(result.isActive).toBe(true);
    });
  });

  describe('createReview', () => {
    it('should create review', async () => {
      const result = await controller.createReview(mockCustomerUser, 'rest-uuid', {
        rating: 5,
        comment: 'Great!',
        orderId: 'order-uuid',
      });
      expect(mockRestaurantsService.createReview).toHaveBeenCalled();
      expect(result.rating).toBe(5);
    });
  });
});

describe('MenuItemsController', () => {
  let controller: MenuItemsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MenuItemsController],
      providers: [{ provide: RestaurantsService, useValue: mockRestaurantsService }],
    }).compile();

    controller = module.get<MenuItemsController>(MenuItemsController);
    jest.clearAllMocks();
  });

  describe('updateMenuItem', () => {
    it('should update menu item', async () => {
      const result = await controller.updateMenuItem(mockOwnerUser, 'item-uuid', { price: 249 });
      expect(mockRestaurantsService.updateMenuItem).toHaveBeenCalledWith('item-uuid', 'owner-uuid-1', { price: 249 });
      expect(result.price).toBe(249);
    });
  });

  describe('updateStock', () => {
    it('should update item stock', async () => {
      const result = await controller.updateStock(mockOwnerUser, 'item-uuid', { stockCount: 50 });
      expect(mockRestaurantsService.updateStock).toHaveBeenCalledWith('item-uuid', 'owner-uuid-1', { stockCount: 50 });
      expect(result.stockCount).toBe(50);
    });
  });

  describe('deleteMenuItem', () => {
    it('should delete a menu item', async () => {
      await controller.deleteMenuItem(mockOwnerUser, 'item-uuid');
      expect(mockRestaurantsService.deleteMenuItem).toHaveBeenCalledWith('item-uuid', 'owner-uuid-1');
    });
  });
});

describe('ReviewsController', () => {
  let controller: ReviewsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReviewsController],
      providers: [{ provide: RestaurantsService, useValue: mockRestaurantsService }],
    }).compile();

    controller = module.get<ReviewsController>(ReviewsController);
    jest.clearAllMocks();
  });

  describe('replyToReview', () => {
    it('should reply to a review', async () => {
      const result = await controller.replyToReview(mockOwnerUser, 'review-uuid', {
        ownerReply: 'Thank you!',
      });
      expect(mockRestaurantsService.replyToReview).toHaveBeenCalledWith(
        'review-uuid',
        'owner-uuid-1',
        { ownerReply: 'Thank you!' },
      );
      expect(result.ownerReply).toBe('Thank you!');
    });
  });
});
