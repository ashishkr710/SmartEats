import { Test, type TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DriversService } from './drivers.service';
import { DriverProfile } from './entities/driver-profile.entity';
import { RedisService } from '../shared/redis/redis.service';
import { Logger } from '../shared/logger/logger.service';

const mockDriverRepo = {
  findOne: jest.fn(),
};

const mockRedisClient = {
  geoadd: jest.fn(),
  hset: jest.fn(),
  expire: jest.fn(),
  zrem: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  hgetall: jest.fn(),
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

const DRIVER_ID = 'driver-uuid-1';
const MOCK_PROFILE = { id: DRIVER_ID, city: 'bengaluru', isVerified: true };

describe('DriversService', () => {
  let service: DriversService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DriversService,
        { provide: getRepositoryToken(DriverProfile), useValue: mockDriverRepo },
        { provide: RedisService, useValue: mockRedisService },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<DriversService>(DriversService);
    jest.clearAllMocks();
  });

  describe('getProfile', () => {
    it('should return driver profile if found', async () => {
      mockDriverRepo.findOne.mockResolvedValue(MOCK_PROFILE);
      const result = await service.getProfile(DRIVER_ID);
      expect(result).toEqual(MOCK_PROFILE);
    });

    it('should throw NotFoundException if driver not found', async () => {
      mockDriverRepo.findOne.mockResolvedValue(null);
      await expect(service.getProfile(DRIVER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateStatus', () => {
    it('should set driver ONLINE in Redis GEO and Hash', async () => {
      await service.updateStatus(DRIVER_ID, {
        status: 'ONLINE',
        latitude: 12.97,
        longitude: 77.59,
        city: 'bengaluru',
      });

      expect(mockRedisClient.geoadd).toHaveBeenCalledWith('drivers:geo:bengaluru', 77.59, 12.97, DRIVER_ID);
      expect(mockRedisClient.hset).toHaveBeenCalledWith(`driver:status:${DRIVER_ID}`, expect.any(Object));
      expect(mockRedisClient.expire).toHaveBeenCalledWith(`driver:status:${DRIVER_ID}`, 60);
    });

    it('should throw error if going ONLINE without location', async () => {
      await expect(
        service.updateStatus(DRIVER_ID, { status: 'ONLINE' }),
      ).rejects.toThrow('Location and city required to go online');
    });

    it('should set driver OFFLINE in Redis GEO and Hash', async () => {
      mockDriverRepo.findOne.mockResolvedValue(MOCK_PROFILE); // needed to fetch city if missing

      await service.updateStatus(DRIVER_ID, { status: 'OFFLINE' });

      expect(mockRedisClient.zrem).toHaveBeenCalledWith('drivers:geo:bengaluru', DRIVER_ID);
      expect(mockRedisClient.del).toHaveBeenCalledWith(`driver:status:${DRIVER_ID}`);
    });
  });

  describe('heartbeat', () => {
    it('should update lastSeen if driver is ONLINE', async () => {
      mockRedisClient.exists.mockResolvedValue(1);

      await service.heartbeat(DRIVER_ID, 12.97, 77.59);

      expect(mockRedisClient.hset).toHaveBeenCalledWith(`driver:status:${DRIVER_ID}`, 'lastSeen', expect.any(String));
      expect(mockRedisClient.expire).toHaveBeenCalledWith(`driver:status:${DRIVER_ID}`, 60);
    });

    it('should do nothing if driver is OFFLINE (key not exists)', async () => {
      mockRedisClient.exists.mockResolvedValue(0);

      await service.heartbeat(DRIVER_ID, 12.97, 77.59);

      expect(mockRedisClient.hset).not.toHaveBeenCalled();
    });
  });
});
