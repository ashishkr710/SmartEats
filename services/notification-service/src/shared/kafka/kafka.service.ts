import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, Consumer } from 'kafkajs';
import { Logger } from '../logger/logger.service';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private kafka: Kafka;
  private producer: Producer;
  private consumer: Consumer;
  private handlers: Map<string, (payload: any) => Promise<void>> = new Map();

  constructor(private configService: ConfigService, private logger: Logger) {
    this.kafka = new Kafka({
      clientId: this.configService.get<string>('kafka.clientId'),
      brokers: this.configService.get<string[]>('kafka.brokers') ?? [],
    });
    this.producer = this.kafka.producer();
    this.consumer = this.kafka.consumer({ groupId: this.configService.get<string>('kafka.groupId') ?? 'notification-service-group' });
  }

  async onModuleInit() {
    try {
      await this.producer.connect();
      await this.consumer.connect();
      await this.consumer.run({
        eachMessage: async ({ topic, message }) => {
          const handler = this.handlers.get(topic);
          if (handler && message.value) {
            try {
              const payload = JSON.parse(message.value.toString());
              await handler(payload);
            } catch (err) {
              this.logger.error(`Error handling ${topic}`, err instanceof Error ? err.stack : undefined, 'KafkaService');
            }
          }
        },
      });
    } catch (err) {
      this.logger.error('Failed to connect Kafka', err instanceof Error ? err.stack : undefined, 'KafkaService');
    }
  }

  async onModuleDestroy() {
    await this.producer.disconnect().catch(() => {});
    await this.consumer.disconnect().catch(() => {});
  }

  async subscribe(topic: string, handler: (payload: any) => Promise<void>) {
    this.handlers.set(topic, handler);
    await this.consumer.subscribe({ topic, fromBeginning: false });
  }

  async publish(topic: string, message: any, key?: string) {
    await this.producer.send({ topic, messages: [{ key, value: JSON.stringify(message) }] });
  }
}
