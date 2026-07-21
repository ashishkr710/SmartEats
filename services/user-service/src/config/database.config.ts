import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  url:
    process.env['USER_DB_URL'] ??
    'postgresql://postgres:password@localhost:5432/smarteats_users',
  ssl: process.env['DB_SSL'] === 'true',
  poolMax: parseInt(process.env['DB_POOL_MAX'] ?? '20', 10),
  poolMin: parseInt(process.env['DB_POOL_MIN'] ?? '5', 10),
  idleTimeout: parseInt(process.env['DB_IDLE_TIMEOUT'] ?? '30000', 10),
}));
