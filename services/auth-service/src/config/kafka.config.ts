import { registerAs } from '@nestjs/config';

export default registerAs('kafka', () => ({
  brokers: (process.env['KAFKA_BROKERS'] ?? 'localhost:9092').split(','),
  clientId: process.env['KAFKA_CLIENT_ID'] ?? 'smarteats-auth-service',
  groupIdPrefix: process.env['KAFKA_GROUP_ID_PREFIX'] ?? 'smarteats',
  ssl: process.env['KAFKA_SSL'] === 'true',
  sasl:
    process.env['KAFKA_SASL_MECHANISM']
      ? {
          mechanism: process.env['KAFKA_SASL_MECHANISM'] as 'plain' | 'scram-sha-256' | 'scram-sha-512',
          username: process.env['KAFKA_SASL_USERNAME'] ?? '',
          password: process.env['KAFKA_SASL_PASSWORD'] ?? '',
        }
      : undefined,
}));
