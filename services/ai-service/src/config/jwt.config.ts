import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  secret: process.env['JWT_SECRET'] ?? 'super-secret-jwt-key-change-in-production',
  expiresIn: '7d',
}));
