import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  url: process.env['AUTH_DB_URL'] ?? 'postgresql://postgres:password@localhost:5432/smarteats_auth',
  ssl: process.env['DATABASE_SSL'] === 'true',
  poolMax: parseInt(process.env['DATABASE_POOL_MAX'] ?? '20', 10),
  poolMin: parseInt(process.env['DATABASE_POOL_MIN'] ?? '5', 10),
  idleTimeout: parseInt(process.env['DATABASE_IDLE_TIMEOUT'] ?? '30000', 10),
}));
