import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  port: parseInt(process.env['PORT'] ?? '3006', 10),
  allowedOrigins: (process.env['ALLOWED_ORIGINS'] ?? '').split(',').filter(Boolean),
  internalApiKey: process.env['INTERNAL_API_KEY'] ?? 'internal-secret-key-change-in-production',
}));
