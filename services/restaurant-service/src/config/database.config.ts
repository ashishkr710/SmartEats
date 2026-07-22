import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  url:
    process.env['RESTAURANT_DB_URL'] ??
    'postgresql://postgres:password@localhost:5432/smarteats_restaurants',
  poolMax: parseInt(process.env['DB_POOL_MAX'] ?? '20', 10),
  poolMin: parseInt(process.env['DB_POOL_MIN'] ?? '5', 10),
  idleTimeout: 30000,
  ssl: process.env['DB_SSL'] === 'true',
}));
