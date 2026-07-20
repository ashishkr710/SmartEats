import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, type ProducerRecord } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from '../logger/logger.service';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private producer!: Producer;
  private readonly kafka: Kafka;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {
    const brokers = this.configService.get<string[]>('kafka.brokers') ?? ['localhost:9092'];
    const clientId = this.configService.get<string>('kafka.clientId') ?? 'smarteats-auth';

    this.kafka = new Kafka({
      clientId,
      brokers,
      retry: {
        initialRetryTime: 100,
        retries: 8,
      },
    });
  }

  async onModuleInit(): Promise<void> {
    this.producer = this.kafka.producer({
      allowAutoTopicCreation: true,
      transactionTimeout: 30000,
    });

    try {
      await this.producer.connect();
      this.logger.log('Kafka producer connected', 'KafkaService');
    } catch (error) {
      this.logger.warn(
        `Kafka producer connection failed (will retry): ${(error as Error).message}`,
        'KafkaService',
      );
      // Don't fail startup — Kafka might be starting up
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.producer.disconnect();
    } catch {
      // Ignore disconnection errors on shutdown
    }
  }

  /**
   * Publish a single event to a Kafka topic.
   * Wraps the payload in the standard event envelope.
   */
  async publish<T>(topic: string, payload: T, key?: string): Promise<void> {
    const event = {
      eventId: uuidv4(),
      eventType: topic,
      version: '1.0.0',
      correlationId: uuidv4(),
      timestamp: new Date().toISOString(),
      source: 'auth-service',
      payload,
    };

    const record: ProducerRecord = {
      topic,
      messages: [
        {
          key: key ?? uuidv4(),
          value: JSON.stringify(event),
          headers: {
            'content-type': 'application/json',
            'event-type': topic,
            'source-service': 'auth-service',
          },
        },
      ],
    };

    try {
      await this.producer.send(record);
      this.logger.debug(`Event published to topic: ${topic}`, 'KafkaService');
    } catch (error) {
      this.logger.error(
        `Failed to publish event to topic ${topic}: ${(error as Error).message}`,
        (error as Error).stack,
        'KafkaService',
      );
      // Don't throw — notification failures should not break the main flow
      // In production, implement the Outbox Pattern for critical events
    }
  }

  async isHealthy(): Promise<boolean> {
    const admin = this.kafka.admin();
    try {
      await admin.connect();
      await admin.listTopics();
      await admin.disconnect();
      return true;
    } catch {
      return false;
    }
  }
}
