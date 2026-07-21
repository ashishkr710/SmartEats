import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  // User service only VERIFIES tokens (never signs them)
  accessSecret:
    process.env['JWT_ACCESS_SECRET'] ??
    'dev-access-secret-must-be-32-chars-padded',
}));
