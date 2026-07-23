import { Test, type TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DeliveriesService } from './deliveries.service';
import { Delivery, DeliveryStatus } from './entities/delivery.entity';
import { DeliveryLocation } from './entities/delivery-location.entity';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';

const mockDeliveryRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
};

const mockLocationRepo = {
  save: jest.fn(),
  findOne: jest.fn(),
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

const DRIVER_ID = 'driver-uuid-1';
const DELIVERY_ID = 'delivery-uuid-1';
const ORDER_ID = 'order-uuid-1';

const MOCK_DELIVERY: Partial<Delivery> = {
  id: DELIVERY_ID,
  orderId: ORDER_ID,
  driverId: DRIVER_ID,
  status: DeliveryStatus.ASSIGNED,
};

describe('DeliveriesService', () => {
  let service: DeliveriesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeliveriesService,
        { provide: getRepositoryToken(Delivery), useValue: mockDeliveryRepo },
        { provide: getRepositoryToken(DeliveryLocation), useValue: mockLocationRepo },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<DeliveriesService>(DeliveriesService);
    jest.clearAllMocks();
  });

  describe('updateStatus', () => {
    it('should throw ForbiddenException if driverId mismatch', async () => {
      mockDeliveryRepo.findOne.mockResolvedValue({ ...MOCK_DELIVERY, driverId: 'other-driver' });

      await expect(
        service.updateStatus(DELIVERY_ID, DRIVER_ID, DeliveryStatus.ACCEPTED),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if already delivered', async () => {
      mockDeliveryRepo.findOne.mockResolvedValue({ ...MOCK_DELIVERY, status: DeliveryStatus.DELIVERED });

      await expect(
        service.updateStatus(DELIVERY_ID, DRIVER_ID, DeliveryStatus.PICKED_UP),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update status to ACCEPTED', async () => {
      mockDeliveryRepo.findOne.mockResolvedValue({ ...MOCK_DELIVERY });
      mockDeliveryRepo.save.mockResolvedValue({ ...MOCK_DELIVERY, status: DeliveryStatus.ACCEPTED });

      const result = await service.updateStatus(DELIVERY_ID, DRIVER_ID, DeliveryStatus.ACCEPTED);
      expect(result.status).toBe(DeliveryStatus.ACCEPTED);
      expect(mockKafkaService.publish).not.toHaveBeenCalled();
    });

    it('should update status to PICKED_UP and publish event', async () => {
      mockDeliveryRepo.findOne.mockResolvedValue({ ...MOCK_DELIVERY, status: DeliveryStatus.ACCEPTED });
      mockDeliveryRepo.save.mockResolvedValue({ ...MOCK_DELIVERY, status: DeliveryStatus.PICKED_UP });

      await service.updateStatus(DELIVERY_ID, DRIVER_ID, DeliveryStatus.PICKED_UP);
      expect(mockKafkaService.publish).toHaveBeenCalledWith('order.picked_up', { orderId: ORDER_ID }, ORDER_ID);
    });

    it('should update status to DELIVERED and publish event', async () => {
      mockDeliveryRepo.findOne.mockResolvedValue({ ...MOCK_DELIVERY, status: DeliveryStatus.PICKED_UP });
      mockDeliveryRepo.save.mockResolvedValue({ ...MOCK_DELIVERY, status: DeliveryStatus.DELIVERED });

      await service.updateStatus(DELIVERY_ID, DRIVER_ID, DeliveryStatus.DELIVERED);
      expect(mockKafkaService.publish).toHaveBeenCalledWith('order.delivered', { orderId: ORDER_ID }, ORDER_ID);
    });
  });

  describe('recordLocation', () => {
    it('should save location', async () => {
      await service.recordLocation(DELIVERY_ID, DRIVER_ID, 12.97, 77.59);
      expect(mockLocationRepo.save).toHaveBeenCalledWith({
        deliveryId: DELIVERY_ID,
        driverId: DRIVER_ID,
        latitude: 12.97,
        longitude: 77.59,
        speed: undefined,
        heading: undefined,
      });
    });
  });
});
