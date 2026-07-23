import { registerAs } from '@nestjs/config';

export default registerAs('redis', () => ({
  host: process.env['REDIS_HOST'] ?? 'localhost',
  port: parseInt(process.env['REDIS_PORT'] ?? '6379', 10),
  password: process.env['REDIS_PASSWORD'] ?? undefined,
  cartTtl: parseInt(process.env['REDIS_CART_TTL'] ?? '1800', 10),       // 30 min
  idempotencyTtl: parseInt(process.env['REDIS_IDEMPOTENCY_TTL'] ?? '86400', 10), // 24 hr
}));
