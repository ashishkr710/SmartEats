import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { MenuCategory } from './menu-category.entity';
import { MenuItem } from './menu-item.entity';
import { RestaurantReview } from './restaurant-review.entity';

export type CuisineType = string;

export interface OpeningHoursSlot {
  open: string;   // "09:00"
  close: string;  // "22:00"
  isOpen: boolean;
}

export interface OpeningHours {
  monday: OpeningHoursSlot;
  tuesday: OpeningHoursSlot;
  wednesday: OpeningHoursSlot;
  thursday: OpeningHoursSlot;
  friday: OpeningHoursSlot;
  saturday: OpeningHoursSlot;
  sunday: OpeningHoursSlot;
}

const defaultOpeningHours: OpeningHours = {
  monday:    { open: '09:00', close: '22:00', isOpen: true },
  tuesday:   { open: '09:00', close: '22:00', isOpen: true },
  wednesday: { open: '09:00', close: '22:00', isOpen: true },
  thursday:  { open: '09:00', close: '22:00', isOpen: true },
  friday:    { open: '09:00', close: '22:00', isOpen: true },
  saturday:  { open: '10:00', close: '23:00', isOpen: true },
  sunday:    { open: '10:00', close: '22:00', isOpen: true },
};

/**
 * Restaurant entity — core listing with geo-location and real-time status.
 */
@Entity('restaurants')
export class Restaurant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  @Index()
  ownerId: string;

  @Column({ name: 'name', type: 'varchar', length: 200 })
  name: string;

  @Column({ name: 'slug', type: 'varchar', length: 200, unique: true })
  @Index()
  slug: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'cuisine_types', type: 'text', array: true, default: '{}' })
  cuisineTypes: string[];

  @Column({ name: 'logo_url', type: 'varchar', length: 500, nullable: true })
  logoUrl: string | null;

  @Column({ name: 'cover_image_url', type: 'varchar', length: 500, nullable: true })
  coverImageUrl: string | null;

  // ─── Address ───────────────────────────────────────────────────────────────

  @Column({ name: 'address_line1', type: 'varchar', length: 255 })
  addressLine1: string;

  @Column({ name: 'address_line2', type: 'varchar', length: 255, nullable: true })
  addressLine2: string | null;

  @Column({ name: 'city', type: 'varchar', length: 100 })
  city: string;

  @Column({ name: 'state', type: 'varchar', length: 100 })
  state: string;

  @Column({ name: 'postal_code', type: 'varchar', length: 20 })
  postalCode: string;

  @Column({ name: 'country', type: 'varchar', length: 2, default: 'IN' })
  country: string;

  @Column({ name: 'latitude', type: 'decimal', precision: 10, scale: 8 })
  latitude: number;

  @Column({ name: 'longitude', type: 'decimal', precision: 11, scale: 8 })
  longitude: number;

  // ─── Contact ───────────────────────────────────────────────────────────────

  @Column({ name: 'phone', type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @Column({ name: 'email', type: 'varchar', length: 255, nullable: true })
  email: string | null;

  // ─── Status ────────────────────────────────────────────────────────────────

  @Column({ name: 'is_active', type: 'boolean', default: false })
  isActive: boolean;

  @Column({ name: 'is_open', type: 'boolean', default: false })
  isOpen: boolean;

  @Column({ name: 'is_veg', type: 'boolean', default: false })
  isVeg: boolean;

  // ─── Order Info ────────────────────────────────────────────────────────────

  @Column({ name: 'min_order_amount', type: 'decimal', precision: 10, scale: 2, default: 0 })
  minOrderAmount: number;

  @Column({ name: 'delivery_fee', type: 'decimal', precision: 10, scale: 2, default: 0 })
  deliveryFee: number;

  @Column({ name: 'avg_delivery_time', type: 'integer', default: 30 })
  avgDeliveryTime: number;

  // ─── Rating (Denormalized) ─────────────────────────────────────────────────

  @Column({ name: 'average_rating', type: 'decimal', precision: 3, scale: 2, default: 0 })
  averageRating: number;

  @Column({ name: 'total_reviews', type: 'integer', default: 0 })
  totalReviews: number;

  // ─── Schedule & Meta ───────────────────────────────────────────────────────

  @Column({ name: 'opening_hours', type: 'jsonb', default: () => `'${JSON.stringify(defaultOpeningHours)}'` })
  openingHours: OpeningHours;

  @Column({ name: 'tags', type: 'text', array: true, default: '{}' })
  tags: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // ─── Relations ────────────────────────────────────────────────────────────

  @OneToMany(() => MenuCategory, (cat) => cat.restaurant, { cascade: true })
  categories: MenuCategory[];

  @OneToMany(() => MenuItem, (item) => item.restaurant)
  menuItems: MenuItem[];

  @OneToMany(() => RestaurantReview, (review) => review.restaurant)
  reviews: RestaurantReview[];
}
