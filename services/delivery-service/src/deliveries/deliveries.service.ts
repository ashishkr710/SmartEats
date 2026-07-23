import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Delivery, DeliveryStatus } from './entities/delivery.entity';
import { DeliveryLocation } from './entities/delivery-location.entity';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';

@Injectable()
export class DeliveriesService {
  constructor(
    @InjectRepository(Delivery)
    private readonly deliveryRepo: Repository<Delivery>,
    @InjectRepository(DeliveryLocation)
    private readonly locationRepo: Repository<DeliveryLocation>,
    private readonly kafkaService: KafkaService,
    private readonly logger: Logger,
  ) {}

  async findById(id: string): Promise<Delivery> {
    const delivery = await this.deliveryRepo.findOne({ where: { id } });
    if (!delivery) throw new NotFoundException('Delivery not found');
    return delivery;
  }

  async getDriverDeliveries(driverId: string): Promise<Delivery[]> {
    return this.deliveryRepo.find({
      where: { driverId },
      order: { createdAt: 'DESC' },
    });
  }

  async updateStatus(id: string, driverId: string, status: DeliveryStatus): Promise<Delivery> {
    const delivery = await this.findById(id);
    
    if (delivery.driverId !== driverId) {
      throw new ForbiddenException('Delivery assigned to another driver');
    }

    if (delivery.status === DeliveryStatus.DELIVERED) {
      throw new BadRequestException('Delivery already completed');
    }

    delivery.status = status;

    if (status === DeliveryStatus.ACCEPTED) {
      delivery.acceptedAt = new Date();
    } else if (status === DeliveryStatus.PICKED_UP) {
      delivery.pickedUpAt = new Date();
      await this.kafkaService.publish('order.picked_up', { orderId: delivery.orderId }, delivery.orderId);
    } else if (status === DeliveryStatus.DELIVERED) {
      delivery.deliveredAt = new Date();
      await this.kafkaService.publish('order.delivered', { orderId: delivery.orderId }, delivery.orderId);
    }

    const saved = await this.deliveryRepo.save(delivery);
    this.logger.log(`Delivery ${id} status updated to ${status}`, 'DeliveriesService');
    return saved;
  }

  async recordLocation(deliveryId: string, driverId: string, lat: number, lng: number, speed?: number, heading?: number): Promise<void> {
    await this.locationRepo.save({
      deliveryId,
      driverId,
      latitude: lat,
      longitude: lng,
      speed,
      heading,
    });
    
    // In a real system, we'd also publish this to Kafka for analytics/ETA prediction
    // await this.kafkaService.publish('driver.location.updated', { deliveryId, driverId, lat, lng });
  }

  async getLatestLocation(deliveryId: string): Promise<DeliveryLocation | null> {
    return this.locationRepo.findOne({
      where: { deliveryId },
      order: { recordedAt: 'DESC' },
    });
  }

  // Internal method called by DispatchService
  async createDelivery(data: Partial<Delivery>): Promise<Delivery> {
    const delivery = this.deliveryRepo.create(data);
    return this.deliveryRepo.save(delivery);
  }
}
