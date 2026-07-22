import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Check,
  Unique,
  Index,
} from 'typeorm';
import { Restaurant } from './restaurant.entity';

/**
 * RestaurantReview — only submitted post-delivery to prevent fraud.
 * Rating is constrained 1–5.
 */
@Entity('restaurant_reviews')
@Unique('UQ_reviews_customer_order', ['customerId', 'orderId'])
@Check('"rating" >= 1 AND "rating" <= 5')
export class RestaurantReview {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'restaurant_id', type: 'uuid' })
  @Index()
  restaurantId: string;

  @Column({ name: 'customer_id', type: 'uuid' })
  @Index()
  customerId: string;

  @Column({ name: 'order_id', type: 'uuid', unique: true })
  orderId: string;

  @Column({ name: 'rating', type: 'smallint' })
  rating: number;

  @Column({ name: 'comment', type: 'text', nullable: true })
  comment: string | null;

  @Column({ name: 'owner_reply', type: 'text', nullable: true })
  ownerReply: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  // ─── Relations ─────────────────────────────────────────────────────────────

  @ManyToOne(() => Restaurant, (r) => r.reviews, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'restaurant_id' })
  restaurant: Restaurant;
}
