import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Consumer, EachMessagePayload } from 'kafkajs';
import { UsersService } from '../users.service';
import { KafkaService } from '../../shared/kafka/kafka.service';
import { Logger } from '../../shared/logger/logger.service';

interface UserCreatedPayload {
  id: string;
  email: string;
  role: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

interface OrderDeliveredPayload {
  orderId: string;
  customerId: string;
  cuisineType: string;
  dishIds: string[];
}

interface KafkaEventEnvelope<T> {
  eventId: string;
  eventType: string;
  source: string;
  payload: T;
}

@Injectable()
export class UserEventsConsumer implements OnModuleInit, OnModuleDestroy {
  private consumer!: Consumer;

  constructor(
    private readonly usersService: UsersService,
    private readonly kafkaService: KafkaService,
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {}

  async onModuleInit(): Promise<void> {
    const groupId =
      this.configService.get<string>('kafka.consumerGroupId') ??
      'user-service-group';

    this.consumer = this.kafkaService.getKafkaInstance().consumer({
      groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });

    try {
      await this.consumer.connect();

      await this.consumer.subscribe({
        topics: ['user.created', 'order.delivered'],
        fromBeginning: false,
      });

      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          await this.handleMessage(payload);
        },
      });

      this.logger.log('Kafka consumer started (topics: user.created, order.delivered)', 'UserEventsConsumer');
    } catch (error) {
      this.logger.warn(
        `Kafka consumer failed to start: ${(error as Error).message}`,
        'UserEventsConsumer',
      );
      // Don't fail startup — service can still serve REST requests
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.consumer.disconnect();
    } catch {
      // Ignore on shutdown
    }
  }

  private async handleMessage({ topic, message }: EachMessagePayload): Promise<void> {
    if (!message.value) return;

    let envelope: KafkaEventEnvelope<unknown>;

    try {
      envelope = JSON.parse(message.value.toString()) as KafkaEventEnvelope<unknown>;
    } catch {
      this.logger.warn(`Failed to parse Kafka message from topic: ${topic}`, 'UserEventsConsumer');
      return;
    }

    try {
      switch (topic) {
        case 'user.created':
          await this.handleUserCreated(envelope.payload as UserCreatedPayload);
          break;

        case 'order.delivered':
          await this.handleOrderDelivered(envelope.payload as OrderDeliveredPayload);
          break;

        default:
          this.logger.warn(`Unknown topic: ${topic}`, 'UserEventsConsumer');
      }
    } catch (error) {
      this.logger.error(
        `Error handling message from topic ${topic}: ${(error as Error).message}`,
        (error as Error).stack,
        'UserEventsConsumer',
      );
      // Don't throw — continue processing other messages
    }
  }

  private async handleUserCreated(payload: UserCreatedPayload): Promise<void> {
    this.logger.log(
      `Received user.created event for user ${payload.id}`,
      'UserEventsConsumer',
    );
    await this.usersService.createProfileFromEvent(payload);
  }

  private async handleOrderDelivered(payload: OrderDeliveredPayload): Promise<void> {
    this.logger.log(
      `Received order.delivered event for customer ${payload.customerId}`,
      'UserEventsConsumer',
    );
    await this.usersService.updateAiTasteProfile({
      customerId: payload.customerId,
      cuisineType: payload.cuisineType,
      dishIds: payload.dishIds,
    });
  }
}
