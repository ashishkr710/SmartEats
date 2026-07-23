import { AppDataSource } from '../data-source';

async function runSeeds(): Promise<void> {
  console.log('🌱 Connecting to database...');
  await AppDataSource.initialize();
  console.log('🌱 Running order service seeds...');

  // Seed sample coupons
  const coupons = [
    {
      id: 'dddd0000-0000-0000-0000-000000000001',
      code: 'WELCOME50',
      discount_type: 'PERCENTAGE',
      discount_value: 50,
      min_order_amount: 100,
      max_discount: 150,
      uses_remaining: 1000,
      is_active: true,
    },
    {
      id: 'dddd0000-0000-0000-0000-000000000002',
      code: 'FLAT100',
      discount_type: 'FLAT',
      discount_value: 100,
      min_order_amount: 299,
      max_discount: null,
      uses_remaining: 500,
      is_active: true,
    },
    {
      id: 'dddd0000-0000-0000-0000-000000000003',
      code: 'FREESHIP',
      discount_type: 'FLAT',
      discount_value: 30,
      min_order_amount: 149,
      max_discount: 30,
      uses_remaining: null, // Unlimited
      is_active: true,
    },
  ];

  for (const coupon of coupons) {
    const exists = await AppDataSource.query(
      'SELECT id FROM coupons WHERE id = $1',
      [coupon.id],
    );
    if (exists.length > 0) {
      console.log(`  ⏭️  Coupon already exists: ${coupon.code}`);
      continue;
    }

    await AppDataSource.query(
      `INSERT INTO coupons (
        id, code, discount_type, discount_value, min_order_amount,
        max_discount, uses_remaining, is_active
       ) VALUES ($1, $2, $3::discount_type_enum, $4, $5, $6, $7, $8)`,
      [
        coupon.id,
        coupon.code,
        coupon.discount_type,
        coupon.discount_value,
        coupon.min_order_amount,
        coupon.max_discount,
        coupon.uses_remaining,
        coupon.is_active,
      ],
    );
    console.log(`  ✅ Coupon created: ${coupon.code}`);
  }

  console.log('\n🌱 Order service seed complete!');
  await AppDataSource.destroy();
}

runSeeds().catch((err: unknown) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
