import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  port: parseInt(process.env['RESTAURANT_SERVICE_PORT'] ?? '3003', 10),
  allowedOrigins: (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:4000').split(','),
}));
