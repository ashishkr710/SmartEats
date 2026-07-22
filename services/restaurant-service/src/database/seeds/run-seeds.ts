/**
 * Restaurant service seed — creates sample restaurants for development.
 * Run: pnpm seed
 */
import { AppDataSource } from '../data-source';

const SAMPLE_RESTAURANTS = [
  {
    id: 'aaaa0000-0000-0000-0000-000000000001',
    owner_id: '00000000-0000-0000-0000-000000000004', // restaurant@smarteats.com
    name: 'The Spice Garden',
    slug: 'the-spice-garden',
    description: 'Authentic South Indian cuisine with a modern twist',
    cuisine_types: ['SOUTH_INDIAN', 'INDIAN'],
    address_line1: '42 Brigade Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postal_code: '560001',
    latitude: 12.9716,
    longitude: 77.5946,
    phone: '+919876543210',
    email: 'info@spicegarden.in',
    is_active: true,
    is_open: true,
    is_veg: false,
    min_order_amount: 149.0,
    delivery_fee: 30.0,
    avg_delivery_time: 35,
    tags: ['popular', 'family', 'dine-in'],
  },
  {
    id: 'aaaa0000-0000-0000-0000-000000000002',
    owner_id: '00000000-0000-0000-0000-000000000004',
    name: 'Wok & Roll',
    slug: 'wok-and-roll',
    description: 'Pan-Asian street food — fast, fresh, and flavorful',
    cuisine_types: ['CHINESE', 'THAI', 'ASIAN'],
    address_line1: '18 MG Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postal_code: '560001',
    latitude: 12.9762,
    longitude: 77.6033,
    phone: '+919876543211',
    is_active: true,
    is_open: true,
    is_veg: false,
    min_order_amount: 199.0,
    delivery_fee: 25.0,
    avg_delivery_time: 25,
    tags: ['fast', 'street-food', 'trending'],
  },
];

const SAMPLE_CATEGORIES = [
  {
    id: 'bbbb0000-0000-0000-0000-000000000001',
    restaurant_id: 'aaaa0000-0000-0000-0000-000000000001',
    name: 'Starters',
    description: 'Perfect appetizers to start your meal',
    sort_order: 0,
  },
  {
    id: 'bbbb0000-0000-0000-0000-000000000002',
    restaurant_id: 'aaaa0000-0000-0000-0000-000000000001',
    name: 'Main Course',
    description: 'Hearty mains — curries, biryanis, and more',
    sort_order: 1,
  },
];

const SAMPLE_ITEMS = [
  {
    id: 'cccc0000-0000-0000-0000-000000000001',
    restaurant_id: 'aaaa0000-0000-0000-0000-000000000001',
    category_id: 'bbbb0000-0000-0000-0000-000000000001',
    name: 'Masala Papadum',
    description: 'Crispy papadums with tangy toppings',
    price: 79.0,
    is_veg: true,
    is_vegan: true,
    is_available: true,
    sort_order: 0,
  },
  {
    id: 'cccc0000-0000-0000-0000-000000000002',
    restaurant_id: 'aaaa0000-0000-0000-0000-000000000001',
    category_id: 'bbbb0000-0000-0000-0000-000000000002',
    name: 'Chicken Biryani',
    description: 'Fragrant basmati rice with succulent chicken and spices',
    price: 299.0,
    is_veg: false,
    is_vegan: false,
    is_available: true,
    sort_order: 0,
  },
  {
    id: 'cccc0000-0000-0000-0000-000000000003',
    restaurant_id: 'aaaa0000-0000-0000-0000-000000000001',
    category_id: 'bbbb0000-0000-0000-0000-000000000002',
    name: 'Paneer Butter Masala',
    description: 'Rich creamy tomato gravy with paneer',
    price: 249.0,
    is_veg: true,
    is_vegan: false,
    is_available: true,
    sort_order: 1,
  },
];

async function runSeeds(): Promise<void> {
  console.log('🌱 Initializing database connection...');
  await AppDataSource.initialize();
  console.log('🌱 Running restaurant service seeds...');

  for (const r of SAMPLE_RESTAURANTS) {
    const exists = await AppDataSource.query(
      'SELECT id FROM restaurants WHERE id = $1',
      [r.id],
    );
    if (exists.length > 0) {
      console.log(`  ⏭️  Restaurant already exists: ${r.name}`);
      continue;
    }

    await AppDataSource.query(
      `INSERT INTO restaurants (
        id, owner_id, name, slug, description, cuisine_types,
        address_line1, city, state, postal_code, latitude, longitude,
        phone, email, is_active, is_open, is_veg,
        min_order_amount, delivery_fee, avg_delivery_time, tags
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12,
        $13, $14, $15, $16, $17,
        $18, $19, $20, $21
      )`,
      [
        r.id, r.owner_id, r.name, r.slug, r.description ?? null, `{${(r.cuisine_types ?? []).join(',')}}`,
        r.address_line1, r.city, r.state, r.postal_code, r.latitude, r.longitude,
        r.phone ?? null, (r as { email?: string }).email ?? null, r.is_active, r.is_open, r.is_veg,
        r.min_order_amount, r.delivery_fee, r.avg_delivery_time, `{${(r.tags ?? []).join(',')}}`,
      ],
    );
    console.log(`  ✅ Restaurant created: ${r.name}`);
  }

  for (const c of SAMPLE_CATEGORIES) {
    const exists = await AppDataSource.query(
      'SELECT id FROM menu_categories WHERE id = $1',
      [c.id],
    );
    if (exists.length > 0) continue;

    await AppDataSource.query(
      `INSERT INTO menu_categories (id, restaurant_id, name, description, sort_order)
       VALUES ($1, $2, $3, $4, $5)`,
      [c.id, c.restaurant_id, c.name, c.description, c.sort_order],
    );
    console.log(`  ✅ Category created: ${c.name}`);
  }

  for (const i of SAMPLE_ITEMS) {
    const exists = await AppDataSource.query(
      'SELECT id FROM menu_items WHERE id = $1',
      [i.id],
    );
    if (exists.length > 0) continue;

    await AppDataSource.query(
      `INSERT INTO menu_items (id, restaurant_id, category_id, name, description, price, is_veg, is_vegan, is_available, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [i.id, i.restaurant_id, i.category_id, i.name, i.description, i.price, i.is_veg, i.is_vegan, i.is_available, i.sort_order],
    );
    console.log(`  ✅ Menu item created: ${i.name}`);
  }

  console.log('\n🌱 Restaurant service seed complete!');
  await AppDataSource.destroy();
}

runSeeds().catch((err: unknown) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
