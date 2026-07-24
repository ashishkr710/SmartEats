import { InjectQueue } from '@nestjs/bull';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Queue } from 'bull';
import { Model } from 'mongoose';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';
import { NotificationJob } from './dto/notification.dto';
import { NotificationLog, NotificationLogDocument } from './entities/notification-log.schema';

export const NOTIFICATION_QUEUE = 'notifications';

@Injectable()
export class NotificationsService implements OnModuleInit {
  constructor(
    @InjectQueue(NOTIFICATION_QUEUE) private readonly notificationQueue: Queue,
    @InjectModel(NotificationLog.name) private readonly logModel: Model<NotificationLogDocument>,
    private readonly kafkaService: KafkaService,
    private readonly logger: Logger,
  ) {}

  async onModuleInit() {
    // Subscribe to all Kafka topics that trigger notifications
    await this.subscribeToKafka();
  }

  private async subscribeToKafka() {
    const topics: Array<{ topic: string; handler: (payload: any) => Promise<void> }> = [
      {
        topic: 'user.created',
        handler: async (payload) => {
          await this.enqueue({ userId: payload.userId, channel: 'email', templateName: 'welcome', to: payload.email, payload: { name: payload.name } });
          await this.enqueue({ userId: payload.userId, channel: 'email', templateName: 'email-verification', to: payload.email, payload: { name: payload.name, verificationUrl: payload.verificationUrl ?? '#' } });
        },
      },
      {
        topic: 'payment.completed',
        handler: async (payload) => {
          await this.enqueue({ userId: payload.customerId, channel: 'email', templateName: 'order-confirmed', to: payload.customerEmail ?? '', payload: { name: payload.customerName ?? 'Customer', orderId: payload.orderId, restaurantName: payload.restaurantName ?? 'Restaurant', eta: payload.estimatedMinutes ?? 30 } });
          await this.enqueue({ userId: payload.customerId, channel: 'push', templateName: 'order-confirmed', to: payload.deviceToken ?? '', payload: { name: payload.customerName ?? 'Customer', orderId: payload.orderId, restaurantName: payload.restaurantName ?? 'Restaurant', eta: payload.estimatedMinutes ?? 30 } });
        },
      },
      {
        topic: 'driver.assigned',
        handler: async (payload) => {
          await this.enqueue({ userId: payload.customerId, channel: 'push', templateName: 'driver-assigned', to: payload.deviceToken ?? '', payload: { driverName: payload.driverName ?? 'Driver', orderId: payload.orderId } });
        },
      },
      {
        topic: 'order.picked_up',
        handler: async (payload) => {
          await this.enqueue({ userId: payload.customerId, channel: 'push', templateName: 'order-picked-up', to: payload.deviceToken ?? '', payload: { driverName: payload.driverName ?? 'Driver', orderId: payload.orderId } });
        },
      },
      {
        topic: 'order.delivered',
        handler: async (payload) => {
          await this.enqueue({ userId: payload.customerId, channel: 'email', templateName: 'order-delivered', to: payload.customerEmail ?? '', payload: { name: payload.customerName ?? 'Customer', orderId: payload.orderId } });
          await this.enqueue({ userId: payload.customerId, channel: 'push', templateName: 'order-delivered', to: payload.deviceToken ?? '', payload: { name: payload.customerName ?? 'Customer', orderId: payload.orderId } });
        },
      },
      {
        topic: 'fraud.detected',
        handler: async (payload) => {
          await this.enqueue({ userId: 'admin', channel: 'email', templateName: 'fraud-alert', to: 'admin@smarteats.app', payload: { orderId: payload.orderId, customerId: payload.customerId, fraudScore: payload.fraudScore, action: payload.action } });
        },
      },
    ];

    for (const { topic, handler } of topics) {
      try {
        await this.kafkaService.subscribe(topic, handler);
        this.logger.log(`Subscribed to Kafka topic: ${topic}`, 'NotificationsService');
      } catch (err) {
        this.logger.error(`Failed to subscribe to ${topic}`, err instanceof Error ? err.stack : undefined, 'NotificationsService');
      }
    }
  }

  async enqueue(job: NotificationJob): Promise<void> {
    await this.notificationQueue.add(job, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 30000 },
      removeOnComplete: true,
    });
    this.logger.debug(`Queued ${job.channel} notification for user ${job.userId} (template: ${job.templateName})`, 'NotificationsService');
  }

  async getLogs(userId: string) {
    return this.logModel.find({ userId }).sort({ createdAt: -1 }).limit(50);
  }

  async getStats() {
    const [total, sent, failed, dlq] = await Promise.all([
      this.logModel.countDocuments(),
      this.logModel.countDocuments({ status: 'sent' }),
      this.logModel.countDocuments({ status: 'failed' }),
      this.logModel.countDocuments({ status: 'dlq' }),
    ]);
    return { total, sent, failed, dlq };
  }
}
