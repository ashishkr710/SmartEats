import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DispatchService } from './dispatch.service';
import { KafkaService } from '../shared/kafka/kafka.service';
import { RedisService } from '../shared/redis/redis.service';
import { Logger } from '../shared/logger/logger.service';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { DeliveryGateway } from '../gateway/delivery.gateway';
import { DeliveryStatus } from '../deliveries/entities/delivery.entity';

const mockKafkaService = {
  subscribe: jest.fn(),
  publish: jest.fn().mockResolvedValue(undefined),
};

const mockRedisClient = {
  geosearch: jest.fn(),
  hgetall: jest.fn(),
  hset: jest.fn(),
};

const mockRedisService = {
  getClient: jest.fn().mockReturnValue(mockRedisClient),
};

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockConfigService = {
  get: jest.fn().mockImplementation((key: string) => {
    if (key === 'dispatch.searchRadiusKm') return 5;
    if (key === 'dispatch.maxAttempts') return 2;
    return null;
  }),
};

const mockDeliveriesService = {
  createDelivery: jest.fn(),
};

const mockGateway = {
  notifyDriverDispatch: jest.fn(),
};

const ORDER_ID = 'order-uuid-1';
const RESTAURANT_ID = 'rest-uuid-1';
const DRIVER_ID = 'driver-uuid-1';

const MOCK_PAYMENT_PAYLOAD = {
  orderId: ORDER_ID,
  restaurantId: RESTAURANT_ID,
  customerId: 'cust-uuid-1',
  totalAmount: 500,
  pickupLat: 12.971,
  pickupLng: 77.594,
  deliveryAddress: {
    latitude: 12.98,
    longitude: 77.6,
    city: 'bengaluru',
  },
};

describe('DispatchService', () => {
  let service: DispatchService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DispatchService,
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: Logger, useValue: mockLogger },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: DeliveriesService, useValue: mockDeliveriesService },
        { provide: DeliveryGateway, useValue: mockGateway },
      ],
    }).compile();

    service = module.get<DispatchService>(DispatchService);
    jest.clearAllMocks();
  });

  describe('dispatchDriver', () => {
    it('should assign a driver if one is online and available', async () => {
      // Setup redis mocks
      mockRedisClient.geosearch.mockResolvedValue([
        [DRIVER_ID, '2.5'], // driver1 at 2.5km
      ]);
      mockRedisClient.hgetall.mockResolvedValue({
        status: 'ONLINE',
        // orderId missing means available
      });

      mockDeliveriesService.createDelivery.mockResolvedValue({ id: 'delivery-123' });

      await service.dispatchDriver(MOCK_PAYMENT_PAYLOAD);

      // Verify geosearch called with right params
      expect(mockRedisClient.geosearch).toHaveBeenCalledWith(
        'drivers:geo:bengaluru',
        'FROMLONLAT', 77.594, 12.971,
        'BYRADIUS', 5, 'km',
        'ASC', 'WITHDIST',
        'COUNT', 5
      );

      // Verify driver locked
      expect(mockRedisClient.hset).toHaveBeenCalledWith(`driver:status:${DRIVER_ID}`, 'orderId', ORDER_ID);

      // Verify delivery created
      expect(mockDeliveriesService.createDelivery).toHaveBeenCalledWith(expect.objectContaining({
        orderId: ORDER_ID,
        driverId: DRIVER_ID,
        status: DeliveryStatus.ASSIGNED,
        distanceKm: 2.5,
      }));

      // Verify WebSocket and Kafka notified
      expect(mockGateway.notifyDriverDispatch).toHaveBeenCalledWith(DRIVER_ID, { id: 'delivery-123' });
      expect(mockKafkaService.publish).toHaveBeenCalledWith('driver.assigned', expect.any(Object), ORDER_ID);
    });

    it('should skip busy drivers and try the next one', async () => {
      mockRedisClient.geosearch.mockResolvedValue([
        ['busy-driver', '1.0'],
        ['available-driver', '2.0'],
      ]);

      mockRedisClient.hgetall
        .mockResolvedValueOnce({ status: 'ONLINE', orderId: 'some-other-order' }) // busy
        .mockResolvedValueOnce({ status: 'ONLINE' }); // available

      mockDeliveriesService.createDelivery.mockResolvedValue({ id: 'delivery-123' });

      await service.dispatchDriver(MOCK_PAYMENT_PAYLOAD);

      expect(mockRedisClient.hset).toHaveBeenCalledWith(`driver:status:available-driver`, 'orderId', ORDER_ID);
      expect(mockGateway.notifyDriverDispatch).toHaveBeenCalledWith('available-driver', { id: 'delivery-123' });
    });

    it('should log error if no drivers found after max attempts', async () => {
      const setTimeoutSpy = jest.spyOn(global, 'setTimeout').mockImplementation((cb) => {
        if (typeof cb === 'function') cb();
        return 0 as any;
      });
      mockRedisClient.geosearch.mockResolvedValue([]); // empty results

      await service.dispatchDriver(MOCK_PAYMENT_PAYLOAD);

      setTimeoutSpy.mockRestore();

      expect(mockRedisClient.geosearch).toHaveBeenCalledTimes(2); // maxAttempts = 2
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining(`Failed to assign driver for order ${ORDER_ID}`),
        undefined,
        'DispatchService'
      );
    });
  });
});
