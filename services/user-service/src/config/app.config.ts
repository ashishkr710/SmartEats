import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  port: parseInt(process.env['USER_SERVICE_PORT'] ?? '3002', 10),
  serviceName: 'user-service',
  allowedOrigins: (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:4000').split(','),
}));
