import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { CustomerProfile } from './customer-profile.entity';

@Entity('favorite_restaurants')
@Unique(['customerId', 'restaurantId'])
export class FavoriteRestaurant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @ManyToOne(() => CustomerProfile, (c) => c.favoriteRestaurants, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'customer_id' })
  customer: CustomerProfile;

  /**
   * References restaurant-service entity.
   * No FK constraint here — cross-service references use eventual consistency.
   */
  @Column({ name: 'restaurant_id', type: 'uuid' })
  restaurantId: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
