import { registerAs } from '@nestjs/config';
export default registerAs('database', () => ({
  url: process.env['DELIVERY_DB_URL'] ?? 'postgresql://postgres:password@localhost:5432/smarteats_delivery',
  ssl: process.env['DB_SSL'] === 'true',
  poolMax: parseInt(process.env['DB_POOL_MAX'] ?? '20', 10),
}));
