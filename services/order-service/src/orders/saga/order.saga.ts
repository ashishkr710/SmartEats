/**
 * Order Saga — Choreography-based distributed transaction handler.
 * Subscribes to Kafka topics from other services (delivery, payment)
 * and reacts to drive the order lifecycle forward.
 */
import { Injectable, OnModuleInit } from '@nestjs/common';
import { KafkaService } from '../../shared/kafka/kafka.service';
import { OrdersService } from '../orders.service';
import { Logger } from '../../shared/logger/logger.service';

interface DriverAssignedPayload {
  orderId: string;
  driverId: string;
}

interface OrderPickedUpPayload {
  orderId: string;
}

interface OrderDeliveredPayload {
  orderId: string;
}

@Injectable()
export class OrderSaga implements OnModuleInit {
  constructor(
    private readonly kafkaService: KafkaService,
    private readonly ordersService: OrdersService,
    private readonly logger: Logger,
  ) {}

  onModuleInit(): void {
    // Register Kafka topic handlers for incoming saga events
    this.kafkaService.registerHandler('driver.assigned', async (payload: unknown) => {
      const p = payload as DriverAssignedPayload;
      this.logger.log(`Saga: driver.assigned for order ${p.orderId}`, 'OrderSaga');
      await this.ordersService.handleDriverAssigned(p);
    });

    this.kafkaService.registerHandler('order.picked_up', async (payload: unknown) => {
      const p = payload as OrderPickedUpPayload;
      this.logger.log(`Saga: order.picked_up for order ${p.orderId}`, 'OrderSaga');
      await this.ordersService.handleOrderPickedUp(p);
    });

    this.kafkaService.registerHandler('order.delivered', async (payload: unknown) => {
      const p = payload as OrderDeliveredPayload;
      this.logger.log(`Saga: order.delivered for order ${p.orderId}`, 'OrderSaga');
      await this.ordersService.handleOrderDelivered(p);
    });

    this.logger.log('Order Saga handlers registered', 'OrderSaga');
  }
}
