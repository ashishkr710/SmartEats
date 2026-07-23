import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KafkaService } from '../shared/kafka/kafka.service';
import { RedisService } from '../shared/redis/redis.service';
import { Logger } from '../shared/logger/logger.service';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { DeliveryGateway } from '../gateway/delivery.gateway';
import { DeliveryStatus } from '../deliveries/entities/delivery.entity';

@Injectable()
export class DispatchService implements OnModuleInit {
  constructor(
    private readonly kafkaService: KafkaService,
    private readonly redisService: RedisService,
    private readonly logger: Logger,
    private readonly configService: ConfigService,
    private readonly deliveriesService: DeliveriesService,
    private readonly gateway: DeliveryGateway,
  ) {}

  onModuleInit() {
    this.kafkaService.subscribe('payment.completed', async (payload) => {
      this.logger.log(`Received payment.completed for order ${payload.orderId}`, 'DispatchService');
      await this.dispatchDriver(payload);
    });
  }

  async dispatchDriver(payload: any): Promise<void> {
    const { orderId, restaurantId, customerId, totalAmount, deliveryAddress } = payload;
    
    // In a real system, we'd fetch the restaurant's location from the restaurant-service or payload
    // For this implementation, we assume it's passed in the payload or we mock it
    const pickupLat = payload.pickupLat || 12.9716; 
    const pickupLng = payload.pickupLng || 77.5946;
    const dropoffLat = deliveryAddress.latitude;
    const dropoffLng = deliveryAddress.longitude;
    const city = deliveryAddress.city || 'bengaluru';

    const radius = this.configService.get<number>('dispatch.searchRadiusKm') ?? 5;
    const maxAttempts = this.configService.get<number>('dispatch.maxAttempts') ?? 3;
    
    const redis = this.redisService.getClient();
    const geoKey = `drivers:geo:${city.toLowerCase()}`;

    let assignedDriverId: string | null = null;

    // Dispatch loop (exponential backoff / radius expansion could be added here)
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      this.logger.debug(`Dispatch attempt ${attempt} for order ${orderId} in radius ${radius}km`, 'DispatchService');
      
      // GEORADIUS is deprecated in newer Redis, GEOSEARCH is preferred, but GEORADIUS is widely supported.
      // Returns [ [driverId, distance], ... ]
      const drivers = await redis.geosearch(
        geoKey,
        'FROMLONLAT', pickupLng, pickupLat,
        'BYRADIUS', radius, 'km',
        'ASC', 'WITHDIST',
        'COUNT', 5
      ) as unknown as [string, string][];

      if (drivers.length === 0) {
        this.logger.warn(`No drivers found for order ${orderId} in attempt ${attempt}. Waiting 5s...`, 'DispatchService');
        await new Promise((resolve) => setTimeout(resolve, 5000));
        continue; // Expand radius or wait in a real app
      }

      // Find an available driver
      for (const [driverId, distanceStr] of drivers) {
        const statusKey = `driver:status:${driverId}`;
        const statusData = await redis.hgetall(statusKey);

        if (statusData && statusData.status === 'ONLINE' && !statusData.orderId) {
          // Found an available driver!
          assignedDriverId = driverId;
          const distanceKm = parseFloat(distanceStr);
          
          this.logger.log(`Matched driver ${driverId} for order ${orderId} at distance ${distanceKm}km`, 'DispatchService');

          // Lock the driver immediately
          await redis.hset(statusKey, 'orderId', orderId);

          // Create delivery record
          const delivery = await this.deliveriesService.createDelivery({
            orderId,
            driverId,
            status: DeliveryStatus.ASSIGNED,
            pickupLat,
            pickupLng,
            dropoffLat,
            dropoffLng,
            assignedAt: new Date(),
            distanceKm,
            estimatedDeliveryMinutes: Math.ceil(distanceKm * 5) + 15, // 5 min/km + 15 min prep
          });

          // Notify the driver via WebSocket
          this.gateway.notifyDriverDispatch(driverId, delivery);

          // Publish assigned event
          await this.kafkaService.publish('driver.assigned', {
            orderId,
            driverId,
            deliveryId: delivery.id,
          }, orderId);

          break; // Break the inner loop
        }
      }

      if (assignedDriverId) break; // Break the outer loop if we found one
      
      // If we got here, drivers were found but none were available. Wait and retry.
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }

    if (!assignedDriverId) {
      this.logger.error(`Failed to assign driver for order ${orderId} after ${maxAttempts} attempts`, undefined, 'DispatchService');
      // In a real system, publish a dispatch.failed event so the order service can cancel/refund
    }
  }
}
