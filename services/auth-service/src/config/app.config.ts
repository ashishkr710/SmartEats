import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  port: parseInt(process.env['AUTH_SERVICE_PORT'] ?? '3001', 10),
  bcryptRounds: parseInt(process.env['BCRYPT_ROUNDS'] ?? '12', 10),
  allowedOrigins: process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:4000'],
  internalServiceToken: process.env['INTERNAL_SERVICE_TOKEN'] ?? '',
}));
