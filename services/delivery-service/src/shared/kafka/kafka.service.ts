import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, Consumer } from 'kafkajs';
import { Logger } from '../logger/logger.service';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private kafka: Kafka;
  private producer: Producer;
  private consumer: Consumer;
  private consumerHandlers: Map<string, (payload: any, key: string | null) => Promise<void>> = new Map();

  constructor(
    private configService: ConfigService,
    private logger: Logger,
  ) {
    this.kafka = new Kafka({
      clientId: this.configService.get<string>('kafka.clientId'),
      brokers: this.configService.get<string[]>('kafka.brokers') ?? [],
    });
    this.producer = this.kafka.producer();
    this.consumer = this.kafka.consumer({
      groupId: this.configService.get<string>('kafka.groupId') ?? 'delivery-service-group',
    });
  }

  async onModuleInit() {
    try {
      await this.producer.connect();
      this.logger.log('Kafka Producer connected', 'KafkaService');
      await this.consumer.connect();
      this.logger.log('Kafka Consumer connected', 'KafkaService');

      await this.consumer.run({
        eachMessage: async ({ topic, message }) => {
          const handler = this.consumerHandlers.get(topic);
          if (handler && message.value) {
            try {
              const payload = JSON.parse(message.value.toString());
              const key = message.key ? message.key.toString() : null;
              await handler(payload, key);
            } catch (err) {
              this.logger.error(`Error processing Kafka message on topic ${topic}`, err instanceof Error ? err.stack : undefined, 'KafkaService');
            }
          }
        },
      });
    } catch (err) {
      this.logger.error('Failed to connect to Kafka', err instanceof Error ? err.stack : undefined, 'KafkaService');
    }
  }

  async onModuleDestroy() {
    await this.producer.disconnect();
    await this.consumer.disconnect();
  }

  async publish(topic: string, message: any, key?: string) {
    try {
      await this.producer.send({
        topic,
        messages: [{ key, value: JSON.stringify(message) }],
      });
      this.logger.debug(`Published message to ${topic}`, 'KafkaService');
    } catch (err) {
      this.logger.error(`Failed to publish message to ${topic}`, err instanceof Error ? err.stack : undefined, 'KafkaService');
      throw err;
    }
  }

  async subscribe(topic: string, handler: (payload: any, key: string | null) => Promise<void>) {
    this.consumerHandlers.set(topic, handler);
    await this.consumer.subscribe({ topic, fromBeginning: false });
    this.logger.log(`Subscribed to topic: ${topic}`, 'KafkaService');
  }
}
