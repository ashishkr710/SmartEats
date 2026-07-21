import { registerAs } from '@nestjs/config';

export default registerAs('kafka', () => ({
  brokers: (process.env['KAFKA_BROKERS'] ?? 'localhost:9092').split(','),
  clientId: process.env['KAFKA_CLIENT_ID'] ?? 'smarteats-user-service',
  consumerGroupId:
    process.env['KAFKA_CONSUMER_GROUP_ID'] ?? 'user-service-group',
}));
