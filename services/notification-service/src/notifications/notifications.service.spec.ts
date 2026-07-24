import { Test, type TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { getQueueToken } from '@nestjs/bull';
import { NotificationsService, NOTIFICATION_QUEUE } from './notifications.service';
import { NotificationLog } from './entities/notification-log.schema';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';

const NOTIFICATION_LOG_TOKEN = 'NotificationLog';

const mockQueue = { add: jest.fn().mockResolvedValue(undefined) };
const mockLogModel = {
  find: jest.fn().mockReturnValue({ sort: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue([]) }) }),
  countDocuments: jest.fn().mockResolvedValue(10),
};
const mockKafkaService = { subscribe: jest.fn().mockResolvedValue(undefined) };
const mockLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

describe('NotificationsService', () => {
  let service: NotificationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getQueueToken(NOTIFICATION_QUEUE), useValue: mockQueue },
        { provide: getModelToken(NOTIFICATION_LOG_TOKEN), useValue: mockLogModel },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
    jest.clearAllMocks();
  });

  describe('enqueue', () => {
    it('should add a job to the BullMQ queue', async () => {
      const job = {
        userId: 'user-1',
        channel: 'email' as const,
        templateName: 'welcome',
        to: 'user@example.com',
        payload: { name: 'Test User' },
      };

      await service.enqueue(job);

      expect(mockQueue.add).toHaveBeenCalledWith(job, expect.objectContaining({ attempts: 3 }));
    });

    it('should use exponential backoff retry strategy', async () => {
      await service.enqueue({ userId: 'u1', channel: 'push', templateName: 'order-confirmed', to: 'token-xyz', payload: {} });

      expect(mockQueue.add).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ backoff: { type: 'exponential', delay: 30000 } }),
      );
    });
  });

  describe('getStats', () => {
    it('should return notification delivery counts', async () => {
      mockLogModel.countDocuments.mockResolvedValue(100);

      const stats = await service.getStats();

      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('sent');
      expect(stats).toHaveProperty('failed');
      expect(stats).toHaveProperty('dlq');
    });
  });

  describe('getLogs', () => {
    it('should return logs for a specific user', async () => {
      const mockLogs = [{ userId: 'user-1', templateName: 'welcome', status: 'sent' }];
      mockLogModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue(mockLogs) }),
      });

      const logs = await service.getLogs('user-1');

      expect(logs).toEqual(mockLogs);
      expect(mockLogModel.find).toHaveBeenCalledWith({ userId: 'user-1' });
    });
  });
});
