import { Test, type TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CartService } from './cart.service';
import { RedisService } from '../shared/redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { Logger } from '../shared/logger/logger.service';

const mockRedisService = {
  getJson: jest.fn(),
  setJson: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(1),
};

const mockConfigService = {
  get: jest.fn().mockReturnValue(1800),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const CUSTOMER_ID = 'customer-uuid-1';
const RESTAURANT_ID = 'restaurant-uuid-1';
const OTHER_RESTAURANT_ID = 'restaurant-uuid-2';

const SAMPLE_ITEM = {
  menuItemId: 'item-uuid-1',
  restaurantId: RESTAURANT_ID,
  name: 'Chicken Biryani',
  price: 299,
  quantity: 2,
};

describe('CartService', () => {
  let service: CartService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: RedisService, useValue: mockRedisService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
    jest.clearAllMocks();
  });

  describe('getCart', () => {
    it('should return an empty cart if none exists', async () => {
      mockRedisService.getJson.mockResolvedValue(null);
      const cart = await service.getCart(CUSTOMER_ID);
      expect(cart.items).toEqual([]);
      expect(cart.restaurantId).toBeNull();
    });

    it('should return existing cart from Redis', async () => {
      const cachedCart = { customerId: CUSTOMER_ID, restaurantId: RESTAURANT_ID, items: [SAMPLE_ITEM], couponCode: null, discountAmount: 0, updatedAt: new Date().toISOString() };
      mockRedisService.getJson.mockResolvedValue(cachedCart);
      const cart = await service.getCart(CUSTOMER_ID);
      expect(cart.restaurantId).toBe(RESTAURANT_ID);
      expect(cart.items.length).toBe(1);
    });
  });

  describe('addItem', () => {
    it('should add an item to an empty cart', async () => {
      mockRedisService.getJson.mockResolvedValue(null); // empty cart
      const cart = await service.addItem(CUSTOMER_ID, SAMPLE_ITEM);
      expect(cart.items.length).toBe(1);
      expect(cart.items[0].name).toBe('Chicken Biryani');
      expect(cart.restaurantId).toBe(RESTAURANT_ID);
    });

    it('should increment quantity when same item is added', async () => {
      mockRedisService.getJson.mockResolvedValue({
        customerId: CUSTOMER_ID,
        restaurantId: RESTAURANT_ID,
        items: [{ ...SAMPLE_ITEM, addedAt: new Date().toISOString() }],
        couponCode: null,
        discountAmount: 0,
        updatedAt: new Date().toISOString(),
      });

      const cart = await service.addItem(CUSTOMER_ID, { ...SAMPLE_ITEM, quantity: 1 });
      expect(cart.items.length).toBe(1);
      expect(cart.items[0].quantity).toBe(3); // 2 + 1
    });

    it('should throw ConflictException when adding item from different restaurant', async () => {
      mockRedisService.getJson.mockResolvedValue({
        customerId: CUSTOMER_ID,
        restaurantId: RESTAURANT_ID,
        items: [{ ...SAMPLE_ITEM, addedAt: new Date().toISOString() }],
        couponCode: null,
        discountAmount: 0,
        updatedAt: new Date().toISOString(),
      });

      await expect(
        service.addItem(CUSTOMER_ID, { ...SAMPLE_ITEM, restaurantId: OTHER_RESTAURANT_ID }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateItem', () => {
    it('should update item quantity', async () => {
      mockRedisService.getJson.mockResolvedValue({
        customerId: CUSTOMER_ID,
        restaurantId: RESTAURANT_ID,
        items: [{ ...SAMPLE_ITEM, addedAt: new Date().toISOString() }],
        couponCode: null,
        discountAmount: 0,
        updatedAt: new Date().toISOString(),
      });

      const cart = await service.updateItem(CUSTOMER_ID, SAMPLE_ITEM.menuItemId, { quantity: 5 });
      expect(cart.items[0].quantity).toBe(5);
    });

    it('should remove item when quantity is 0', async () => {
      mockRedisService.getJson.mockResolvedValue({
        customerId: CUSTOMER_ID,
        restaurantId: RESTAURANT_ID,
        items: [{ ...SAMPLE_ITEM, addedAt: new Date().toISOString() }],
        couponCode: null,
        discountAmount: 0,
        updatedAt: new Date().toISOString(),
      });

      const cart = await service.updateItem(CUSTOMER_ID, SAMPLE_ITEM.menuItemId, { quantity: 0 });
      expect(cart.items.length).toBe(0);
      expect(cart.restaurantId).toBeNull(); // reset when empty
    });

    it('should throw NotFoundException for unknown item', async () => {
      mockRedisService.getJson.mockResolvedValue({
        customerId: CUSTOMER_ID,
        restaurantId: RESTAURANT_ID,
        items: [],
        couponCode: null,
        discountAmount: 0,
        updatedAt: new Date().toISOString(),
      });

      await expect(
        service.updateItem(CUSTOMER_ID, 'nonexistent-uuid', { quantity: 1 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('clearCart', () => {
    it('should delete cart from Redis', async () => {
      await service.clearCart(CUSTOMER_ID);
      expect(mockRedisService.del).toHaveBeenCalledWith(`cart:${CUSTOMER_ID}`);
    });
  });

  describe('getSubtotal', () => {
    it('should calculate subtotal correctly', () => {
      const cart = {
        customerId: CUSTOMER_ID,
        restaurantId: RESTAURANT_ID,
        items: [
          { ...SAMPLE_ITEM, price: 299, quantity: 2, addedAt: '' },
          { ...SAMPLE_ITEM, menuItemId: 'item-2', price: 79, quantity: 1, addedAt: '' },
        ],
        couponCode: null,
        discountAmount: 0,
        updatedAt: '',
      };

      expect(service.getSubtotal(cart)).toBe(677); // 299*2 + 79*1
    });
  });
});
