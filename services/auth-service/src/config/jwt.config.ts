import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  accessSecret:
    process.env['JWT_ACCESS_SECRET'] ?? 'CHANGE_ME_access_secret_must_be_at_least_32_chars',
  refreshSecret:
    process.env['JWT_REFRESH_SECRET'] ?? 'CHANGE_ME_refresh_secret_must_be_at_least_32_chars',
  accessTtl: parseInt(process.env['JWT_ACCESS_TTL'] ?? '900', 10),   // 15 minutes
  refreshTtl: parseInt(process.env['JWT_REFRESH_TTL'] ?? '604800', 10), // 7 days
}));
