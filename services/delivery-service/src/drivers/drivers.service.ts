import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DriverProfile } from './entities/driver-profile.entity';
import { RedisService } from '../shared/redis/redis.service';
import { Logger } from '../shared/logger/logger.service';
import { UpdateDriverStatusDto } from './dto/driver.dto';

@Injectable()
export class DriversService {
  constructor(
    @InjectRepository(DriverProfile)
    private readonly driverRepo: Repository<DriverProfile>,
    private readonly redisService: RedisService,
    private readonly logger: Logger,
  ) {}

  async getProfile(driverId: string): Promise<DriverProfile> {
    const profile = await this.driverRepo.findOne({ where: { id: driverId } });
    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }
    return profile;
  }

  async updateStatus(driverId: string, dto: UpdateDriverStatusDto): Promise<void> {
    const redis = this.redisService.getClient();

    if (dto.status === 'ONLINE') {
      if (!dto.latitude || !dto.longitude || !dto.city) {
        throw new Error('Location and city required to go online');
      }

      // Add to GEO index
      const geoKey = `drivers:geo:${dto.city.toLowerCase()}`;
      await redis.geoadd(geoKey, dto.longitude, dto.latitude, driverId);

      // Set status in hash with TTL (heartbeat)
      const statusKey = `driver:status:${driverId}`;
      await redis.hset(statusKey, {
        status: 'ONLINE',
        lastSeen: Date.now().toString(),
      });
      await redis.expire(statusKey, 60); // 60s TTL - requires heartbeat

      this.logger.debug(`Driver ${driverId} went ONLINE in ${dto.city}`, 'DriversService');
    } else {
      // Go offline
      const statusKey = `driver:status:${driverId}`;
      const city = dto.city || (await this.getProfile(driverId)).city;
      const geoKey = `drivers:geo:${city.toLowerCase()}`;
      
      await redis.zrem(geoKey, driverId);
      await redis.del(statusKey);
      
      this.logger.debug(`Driver ${driverId} went OFFLINE`, 'DriversService');
    }
  }

  // Called by WebSocket gateway on heartbeat
  async heartbeat(driverId: string, lat: number, lng: number): Promise<void> {
    const redis = this.redisService.getClient();
    const statusKey = `driver:status:${driverId}`;
    
    const exists = await redis.exists(statusKey);
    if (exists) {
      await redis.hset(statusKey, 'lastSeen', Date.now().toString());
      await redis.expire(statusKey, 60);

      // We should ideally update GEO position too if city is known,
      // but for simplicity we rely on the client sending city in status updates.
    }
  }
}
