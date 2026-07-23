import { AppDataSource } from '../data-source';

async function runSeeds(): Promise<void> {
  console.log('🌱 Connecting to database...');
  await AppDataSource.initialize();
  console.log('🌱 Running delivery service seeds...');

  const drivers = [
    {
      id: 'driver-0000-0000-0000-000000000001',
      full_name: 'John Doe',
      phone: '+919876543210',
      vehicle_type: 'BIKE',
      vehicle_number: 'KA-01-AB-1234',
      city: 'bengaluru',
      is_verified: true,
      rating: 4.8,
    },
    {
      id: 'driver-0000-0000-0000-000000000002',
      full_name: 'Jane Smith',
      phone: '+919876543211',
      vehicle_type: 'SCOOTER',
      vehicle_number: 'KA-05-XY-9876',
      city: 'bengaluru',
      is_verified: true,
      rating: 4.9,
    },
  ];

  for (const driver of drivers) {
    const exists = await AppDataSource.query(
      'SELECT id FROM driver_profiles WHERE id = $1',
      [driver.id],
    );
    if (exists.length > 0) {
      console.log(`  ⏭️  Driver already exists: ${driver.full_name}`);
      continue;
    }

    await AppDataSource.query(
      `INSERT INTO driver_profiles (
        id, full_name, phone, vehicle_type, vehicle_number, city, is_verified, rating
       ) VALUES ($1, $2, $3, $4::vehicle_type_enum, $5, $6, $7, $8)`,
      [
        driver.id,
        driver.full_name,
        driver.phone,
        driver.vehicle_type,
        driver.vehicle_number,
        driver.city,
        driver.is_verified,
        driver.rating,
      ],
    );
    console.log(`  ✅ Driver created: ${driver.full_name}`);
  }

  console.log('\n🌱 Delivery service seed complete!');
  await AppDataSource.destroy();
}

runSeeds().catch((err: unknown) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
