import { Test, type TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import { OrdersService } from './orders.service';
import { Order, OrderStatus, PaymentStatus } from './entities/order.entity';
import { OrderStatusHistory } from './entities/order-status-history.entity';
import { OutboxEvent } from './entities/outbox-event.entity';
import { CartService } from '../cart/cart.service';
import { CouponsService } from '../coupons/coupons.service';
import { PaymentService } from '../payment/payment.service';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';
import type { CheckoutDto } from './dto/order.dto';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockOrderRepo = {
  findOne: jest.fn(),
  findAndCount: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
};

const mockHistoryRepo = {
  save: jest.fn(),
};

const mockOutboxRepo = {
  save: jest.fn(),
};

const mockDataSource = {
  transaction: jest.fn(),
};

const mockCartService = {
  getCart: jest.fn(),
  getSubtotal: jest.fn(),
  clearCart: jest.fn(),
};

const mockCouponsService = {
  validate: jest.fn(),
  consume: jest.fn(),
};

const mockPaymentService = {
  createPaymentIntent: jest.fn().mockResolvedValue({
    paymentIntentId: 'pi_mock_123',
    clientSecret: 'pi_mock_123_secret',
    status: 'requires_payment_method',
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

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const CUSTOMER_ID = 'customer-uuid-1';
const RESTAURANT_ID = 'restaurant-uuid-1';

const MOCK_CART = {
  customerId: CUSTOMER_ID,
  restaurantId: RESTAURANT_ID,
  items: [{ menuItemId: 'item-1', restaurantId: RESTAURANT_ID, name: 'Biryani', price: 299, quantity: 2, addedAt: '' }],
  couponCode: null,
  discountAmount: 0,
  updatedAt: '',
};

const MOCK_ORDER: Partial<Order> = {
  id: 'order-uuid-1',
  customerId: CUSTOMER_ID,
  restaurantId: RESTAURANT_ID,
  status: OrderStatus.PENDING,
  paymentStatus: PaymentStatus.PENDING,
  totalAmount: 628,
  idempotencyKey: 'idem-key-1',
  updatedAt: new Date(),
};

const CHECKOUT_DTO: CheckoutDto = {
  idempotencyKey: 'idem-key-new',
  deliveryAddress: {
    addressLine1: '1 Test St',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    latitude: 12.97,
    longitude: 77.59,
  },
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('OrdersService', () => {
  let service: OrdersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getRepositoryToken(Order), useValue: mockOrderRepo },
        { provide: getRepositoryToken(OrderStatusHistory), useValue: mockHistoryRepo },
        { provide: getRepositoryToken(OutboxEvent), useValue: mockOutboxRepo },
        { provide: getDataSourceToken(), useValue: mockDataSource },
        { provide: CartService, useValue: mockCartService },
        { provide: CouponsService, useValue: mockCouponsService },
        { provide: PaymentService, useValue: mockPaymentService },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
    jest.clearAllMocks();
  });

  // ─── checkout ─────────────────────────────────────────────────────────────

  describe('checkout', () => {
    it('should return existing order for duplicate idempotency key', async () => {
      mockOrderRepo.findOne.mockResolvedValue(MOCK_ORDER);

      const result = await service.checkout(CUSTOMER_ID, CHECKOUT_DTO);
      expect(result).toEqual(MOCK_ORDER);
      expect(mockPaymentService.createPaymentIntent).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException for empty cart', async () => {
      mockOrderRepo.findOne.mockResolvedValue(null); // no existing order
      mockCartService.getCart.mockResolvedValue({ ...MOCK_CART, items: [], restaurantId: null });

      await expect(service.checkout(CUSTOMER_ID, CHECKOUT_DTO)).rejects.toThrow(BadRequestException);
    });

    it('should create order, clear cart, and publish event', async () => {
      mockOrderRepo.findOne.mockResolvedValue(null);
      mockCartService.getCart.mockResolvedValue(MOCK_CART);
      mockCartService.getSubtotal.mockReturnValue(598);
      mockCartService.clearCart.mockResolvedValue(undefined);

      const savedOrder = { ...MOCK_ORDER, id: 'new-order-uuid' };
      mockDataSource.transaction.mockImplementation(async (fn: (em: any) => Promise<any>) => {
        const em = {
          create: jest.fn().mockReturnValue(savedOrder),
          save: jest.fn().mockResolvedValue(savedOrder),
        };
        return fn(em);
      });

      const result = await service.checkout(CUSTOMER_ID, { ...CHECKOUT_DTO, idempotencyKey: 'unique-key' });
      expect(result.id).toBe('new-order-uuid');
      expect(mockKafkaService.publish).toHaveBeenCalledWith('order.placed', expect.objectContaining({ customerId: CUSTOMER_ID }), 'new-order-uuid');
      expect(mockCartService.clearCart).toHaveBeenCalledWith(CUSTOMER_ID);
    });
  });

  // ─── cancelOrder ──────────────────────────────────────────────────────────

  describe('cancelOrder', () => {
    it('should cancel a PENDING order', async () => {
      mockOrderRepo.findOne.mockResolvedValue({ ...MOCK_ORDER });
      mockOrderRepo.save.mockResolvedValue({ ...MOCK_ORDER, status: OrderStatus.CANCELLED });
      mockHistoryRepo.save.mockResolvedValue({});

      const result = await service.cancelOrder('order-uuid-1', CUSTOMER_ID, { reason: 'Changed my mind' });
      expect(result.status).toBe(OrderStatus.CANCELLED);
    });

    it('should throw ForbiddenException when customer ID does not match', async () => {
      mockOrderRepo.findOne.mockResolvedValue({ ...MOCK_ORDER, customerId: 'other-customer' });

      await expect(
        service.cancelOrder('order-uuid-1', CUSTOMER_ID, { reason: 'x' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when order is already DELIVERED', async () => {
      mockOrderRepo.findOne.mockResolvedValue({ ...MOCK_ORDER, status: OrderStatus.DELIVERED });

      await expect(
        service.cancelOrder('order-uuid-1', CUSTOMER_ID, { reason: 'too late' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException for unknown order', async () => {
      mockOrderRepo.findOne.mockResolvedValue(null);

      await expect(
        service.cancelOrder('nonexistent', CUSTOMER_ID, { reason: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findById ─────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('should return the order for the owning customer', async () => {
      mockOrderRepo.findOne.mockResolvedValue(MOCK_ORDER);

      const result = await service.findById('order-uuid-1', CUSTOMER_ID, 'CUSTOMER');
      expect(result.id).toBe('order-uuid-1');
    });

    it('should allow admin to view any order', async () => {
      mockOrderRepo.findOne.mockResolvedValue(MOCK_ORDER);

      const result = await service.findById('order-uuid-1', 'admin-uuid', 'ADMIN');
      expect(result.id).toBe('order-uuid-1');
    });

    it('should throw ForbiddenException for unrelated customer', async () => {
      mockOrderRepo.findOne.mockResolvedValue(MOCK_ORDER);

      await expect(
        service.findById('order-uuid-1', 'other-customer', 'CUSTOMER'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── Payment Webhook Handlers ─────────────────────────────────────────────

  describe('handlePaymentSuccess', () => {
    it('should update payment status and publish event', async () => {
      mockOrderRepo.findOne.mockResolvedValue({ ...MOCK_ORDER });
      mockOrderRepo.save.mockResolvedValue({ ...MOCK_ORDER, paymentStatus: PaymentStatus.COMPLETED });

      await service.handlePaymentSuccess('order-uuid-1', 'pi_123');
      expect(mockKafkaService.publish).toHaveBeenCalledWith('payment.completed', expect.any(Object), 'order-uuid-1');
    });
  });

  describe('handlePaymentFailure', () => {
    it('should cancel order and publish failure event', async () => {
      mockOrderRepo.findOne.mockResolvedValue({ ...MOCK_ORDER });
      mockOrderRepo.save.mockResolvedValue({});

      await service.handlePaymentFailure('order-uuid-1');
      expect(mockKafkaService.publish).toHaveBeenCalledWith('payment.failed', expect.any(Object), 'order-uuid-1');
    });
  });

  // ─── Saga Handlers ────────────────────────────────────────────────────────

  describe('handleDriverAssigned', () => {
    it('should update driver and transition status', async () => {
      const order = { ...MOCK_ORDER, status: OrderStatus.READY };
      mockOrderRepo.findOne.mockResolvedValue(order);
      mockOrderRepo.save.mockResolvedValue({ ...order, status: OrderStatus.DRIVER_ASSIGNED });
      mockHistoryRepo.save.mockResolvedValue({});

      await service.handleDriverAssigned({ orderId: 'order-uuid-1', driverId: 'driver-uuid-1' });
      expect(mockKafkaService.publish).toHaveBeenCalledWith('order.status.updated', expect.any(Object), 'order-uuid-1');
    });
  });
});
