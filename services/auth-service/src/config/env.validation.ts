/**
 * Environment variable validation.
 * Called once at bootstrap before the app starts.
 * Throws immediately if a required variable is missing.
 */
export function validateEnv(): void {
  const errors: string[] = [];

  // Required in all environments
  const required: string[] = [
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
  ];

  // Required in production
  const requiredInProd: string[] = [
    'AUTH_DB_URL',
    'REDIS_HOST',
    'KAFKA_BROKERS',
    'INTERNAL_SERVICE_TOKEN',
  ];

  for (const key of required) {
    if (!process.env[key]) {
      errors.push(`Missing required environment variable: ${key}`);
    }
  }

  if (process.env['NODE_ENV'] === 'production') {
    for (const key of requiredInProd) {
      if (!process.env[key]) {
        errors.push(`Missing required production environment variable: ${key}`);
      }
    }

    // Validate JWT secret length in production
    if (
      process.env['JWT_ACCESS_SECRET'] &&
      process.env['JWT_ACCESS_SECRET'].length < 32
    ) {
      errors.push('JWT_ACCESS_SECRET must be at least 32 characters in production');
    }

    if (
      process.env['JWT_REFRESH_SECRET'] &&
      process.env['JWT_REFRESH_SECRET'].length < 32
    ) {
      errors.push('JWT_REFRESH_SECRET must be at least 32 characters in production');
    }
  }

  if (errors.length > 0) {
    console.error('\n❌ Environment validation failed:');
    errors.forEach((e) => console.error(`  • ${e}`));
    console.error('\nPlease check your .env file.\n');
    process.exit(1);
  }
}
