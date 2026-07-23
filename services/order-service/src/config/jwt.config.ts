import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  secret: process.env['JWT_SECRET'] ?? 'super-secret-jwt-key-change-in-production',
  accessExpiry: process.env['JWT_ACCESS_EXPIRY'] ?? '15m',
}));
