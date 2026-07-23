import { registerAs } from '@nestjs/config';
export default registerAs('app', () => ({
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  port: parseInt(process.env['DELIVERY_SERVICE_PORT'] ?? '3005', 10),
  allowedOrigins: (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:4000').split(','),
}));
