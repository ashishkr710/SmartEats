import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, type Producer, type ProducerRecord, type Consumer, type EachMessagePayload } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from '../logger/logger.service';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private producer!: Producer;
  private consumer!: Consumer;
  private readonly kafka: Kafka;
  private readonly handlers = new Map<string, (payload: unknown) => Promise<void>>();

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {
    const brokers = this.configService.get<string[]>('kafka.brokers') ?? ['localhost:9092'];
    const clientId = this.configService.get<string>('kafka.clientId') ?? 'smarteats-order';
    const groupId = this.configService.get<string>('kafka.groupId') ?? 'order-service-group';

    this.kafka = new Kafka({ clientId, brokers, retry: { initialRetryTime: 100, retries: 8 } });
    this.consumer = this.kafka.consumer({ groupId });
  }

  async onModuleInit(): Promise<void> {
    this.producer = this.kafka.producer({ allowAutoTopicCreation: true, transactionTimeout: 30000 });

    try {
      await this.producer.connect();
      this.logger.log('Kafka producer connected', 'KafkaService');
    } catch (error) {
      this.logger.warn(`Kafka producer failed to connect: ${(error as Error).message}`, 'KafkaService');
    }

    try {
      await this.consumer.connect();
      this.logger.log('Kafka consumer connected', 'KafkaService');

      const topics = Array.from(this.handlers.keys());
      for (const topic of topics) {
        await this.consumer.subscribe({ topic, fromBeginning: false });
      }

      await this.consumer.run({
        eachMessage: async ({ topic, message }: EachMessagePayload) => {
          const handler = this.handlers.get(topic);
          if (!handler || !message.value) return;
          try {
            const envelope = JSON.parse(message.value.toString()) as { payload: unknown };
            await handler(envelope.payload ?? envelope);
          } catch (error) {
            this.logger.error(
              `Error processing message on ${topic}: ${(error as Error).message}`,
              undefined,
              'KafkaService',
            );
          }
        },
      });
    } catch (error) {
      this.logger.warn(`Kafka consumer failed to connect: ${(error as Error).message}`, 'KafkaService');
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.producer.disconnect();
      await this.consumer.disconnect();
    } catch { /* ignore */ }
  }

  async publish<T>(topic: string, payload: T, key?: string): Promise<void> {
    const event = {
      eventId: uuidv4(),
      eventType: topic,
      version: '1.0.0',
      correlationId: uuidv4(),
      timestamp: new Date().toISOString(),
      source: 'order-service',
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
            'source-service': 'order-service',
          },
        },
      ],
    };

    try {
      await this.producer.send(record);
      this.logger.debug(`Published event to ${topic}`, 'KafkaService');
    } catch (error) {
      this.logger.error(
        `Failed to publish event to ${topic}: ${(error as Error).message}`,
        (error as Error).stack,
        'KafkaService',
      );
    }
  }

  registerHandler(topic: string, handler: (payload: unknown) => Promise<void>): void {
    this.handlers.set(topic, handler);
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
