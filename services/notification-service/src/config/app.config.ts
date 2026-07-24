import { registerAs } from '@nestjs/config';
export default registerAs('app', () => ({
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  port: parseInt(process.env['PORT'] ?? '3007', 10),
  internalApiKey: process.env['INTERNAL_API_KEY'] ?? 'internal-secret-key',
}));
