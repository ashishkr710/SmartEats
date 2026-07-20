/**
 * Database seed for auth service.
 * Creates default admin, test customer, and test driver accounts.
 *
 * Run: pnpm seed
 *
 * ⚠️ Development only — NEVER run in production!
 */
import { AppDataSource } from '../data-source';
import * as bcrypt from 'bcryptjs';

const SEED_PASSWORD = 'DevSeed@123';
const BCRYPT_ROUNDS = 10;

async function runSeeds(): Promise<void> {
  console.log('🌱 Initializing database connection...');
  await AppDataSource.initialize();

  console.log('🌱 Running auth service seeds...');

  const hashedPassword = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);

  const users = [
    {
      email: 'admin@smarteats.com',
      phone: '+91-9000000001',
      password_hash: hashedPassword,
      role: 'ADMIN',
      is_active: true,
      is_verified: true,
    },
    {
      email: 'customer@smarteats.com',
      phone: '+91-9000000002',
      password_hash: hashedPassword,
      role: 'CUSTOMER',
      is_active: true,
      is_verified: true,
    },
    {
      email: 'driver@smarteats.com',
      phone: '+91-9000000003',
      password_hash: hashedPassword,
      role: 'DRIVER',
      is_active: true,
      is_verified: true,
    },
    {
      email: 'restaurant@smarteats.com',
      phone: '+91-9000000004',
      password_hash: hashedPassword,
      role: 'RESTAURANT_OWNER',
      is_active: true,
      is_verified: true,
    },
  ];

  for (const user of users) {
    // Check if already exists
    const exists = await AppDataSource.query(
      'SELECT id FROM users_auth WHERE email = $1',
      [user.email],
    );

    if (exists.length === 0) {
      await AppDataSource.query(
        `INSERT INTO users_auth (email, phone, password_hash, role, is_active, is_verified)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [user.email, user.phone, user.password_hash, user.role, user.is_active, user.is_verified],
      );
      console.log(`  ✅ Created ${user.role}: ${user.email}`);
    } else {
      console.log(`  ⏭️  Already exists: ${user.email}`);
    }
  }

  console.log('\n🌱 Seed complete!');
  console.log(`\n📋 Default credentials (password: ${SEED_PASSWORD}):`);
  console.log('   Admin:              admin@smarteats.com');
  console.log('   Customer:           customer@smarteats.com');
  console.log('   Driver:             driver@smarteats.com');
  console.log('   Restaurant Owner:   restaurant@smarteats.com');

  await AppDataSource.destroy();
}

runSeeds().catch((err: unknown) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
