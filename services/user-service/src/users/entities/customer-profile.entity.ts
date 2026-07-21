import {
  Entity,
  PrimaryColumn,
  Column,
  OneToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserProfile } from './user-profile.entity';
import type { DeliveryAddress } from './delivery-address.entity';
import type { FavoriteRestaurant } from './favorite-restaurant.entity';
import type { AiTasteProfile } from './ai-taste-profile.entity';

export type DietaryPreference = 'VEGETARIAN' | 'VEGAN' | 'HALAL' | 'KOSHER' | 'GLUTEN_FREE' | 'DAIRY_FREE';
export type SpicePreference = 'NONE' | 'MILD' | 'MEDIUM' | 'HOT' | 'EXTRA_HOT';

@Entity('customer_profiles')
export class CustomerProfile {
  @PrimaryColumn('uuid')
  id: string;

  @OneToOne(() => UserProfile)
  @JoinColumn({ name: 'id' })
  userProfile: UserProfile;

  @Column({
    name: 'dietary_preferences',
    type: 'text',
    array: true,
    default: [],
  })
  dietaryPreferences: DietaryPreference[];

  @Column({
    name: 'spice_preference',
    type: 'enum',
    enum: ['NONE', 'MILD', 'MEDIUM', 'HOT', 'EXTRA_HOT'],
    default: 'MEDIUM',
  })
  spicePreference: SpicePreference;

  @Column({
    name: 'allergies',
    type: 'text',
    array: true,
    default: [],
  })
  allergies: string[];

  @Column({
    name: 'favorite_cuisines',
    type: 'text',
    array: true,
    default: [],
  })
  favoriteCuisines: string[];

  @Column({ name: 'total_orders', default: 0 })
  totalOrders: number;

  @Column({ name: 'loyalty_points', default: 0 })
  loyaltyPoints: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // Relations
  @OneToMany('DeliveryAddress', 'customer', { cascade: true })
  addresses: DeliveryAddress[];

  @OneToMany('FavoriteRestaurant', 'customer', { cascade: true })
  favoriteRestaurants: FavoriteRestaurant[];

  @OneToOne('AiTasteProfile', 'customer', { cascade: true })
  aiTasteProfile: AiTasteProfile;
}
