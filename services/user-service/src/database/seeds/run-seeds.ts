/**
 * User service seed — creates profile records for the auth service dev accounts.
 * 
 * Run: pnpm seed
 * 
 * NOTE: These UUIDs must match the ones created by auth-service seeds.
 * In production, profiles are created automatically via Kafka user.created events.
 */
import { AppDataSource } from '../data-source';

const DEV_USERS = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'admin@smarteats.com',
    role: 'ADMIN',
    firstName: 'Admin',
    lastName: 'User',
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    email: 'customer@smarteats.com',
    role: 'CUSTOMER',
    firstName: 'Ashish',
    lastName: 'Kumar',
  },
  {
    id: '00000000-0000-0000-0000-000000000003',
    email: 'driver@smarteats.com',
    role: 'DRIVER',
    firstName: 'Ramesh',
    lastName: 'Driver',
  },
  {
    id: '00000000-0000-0000-0000-000000000004',
    email: 'restaurant@smarteats.com',
    role: 'RESTAURANT_OWNER',
    firstName: 'Suresh',
    lastName: 'Owner',
  },
];

async function runSeeds(): Promise<void> {
  console.log('🌱 Initializing database connection...');
  await AppDataSource.initialize();
  console.log('🌱 Running user service seeds...');

  for (const user of DEV_USERS) {
    // Check if profile already exists
    const exists = await AppDataSource.query(
      'SELECT id FROM user_profiles WHERE id = $1',
      [user.id],
    );

    if (exists.length > 0) {
      console.log(`  ⏭️  Profile already exists: ${user.email}`);
      continue;
    }

    // Create base profile
    await AppDataSource.query(
      `INSERT INTO user_profiles (id, email, role, first_name, last_name, is_active)
       VALUES ($1, $2, $3, $4, $5, true)`,
      [user.id, user.email, user.role, user.firstName, user.lastName],
    );

    // Create role-specific extension
    if (user.role === 'CUSTOMER') {
      await AppDataSource.query(
        `INSERT INTO customer_profiles (id) VALUES ($1)`,
        [user.id],
      );
      await AppDataSource.query(
        `INSERT INTO ai_taste_profiles (customer_id) VALUES ($1)`,
        [user.id],
      );
    } else if (user.role === 'DRIVER') {
      await AppDataSource.query(
        `INSERT INTO driver_profiles (id) VALUES ($1)`,
        [user.id],
      );
    }

    console.log(`  ✅ Created ${user.role} profile: ${user.email}`);
  }

  console.log('\n🌱 User service seed complete!');
  await AppDataSource.destroy();
}

runSeeds().catch((err: unknown) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
