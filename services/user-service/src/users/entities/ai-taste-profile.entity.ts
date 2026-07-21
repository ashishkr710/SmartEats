import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CustomerProfile } from './customer-profile.entity';

export interface CuisineScores {
  [cuisine: string]: number; // 0.0 to 1.0
}

export interface DishEmbeddings {
  [dishId: string]: number[]; // Vector representation
}

/**
 * AI Taste Profile — built from order history.
 * Updated via Kafka `order.delivered` events.
 * Used by AI service for personalized recommendations.
 */
@Entity('ai_taste_profiles')
export class AiTasteProfile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'customer_id', type: 'uuid', unique: true })
  customerId: string;

  @OneToOne(() => CustomerProfile, (c) => c.aiTasteProfile, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'customer_id' })
  customer: CustomerProfile;

  /**
   * Cuisine preference scores — normalized between 0.0 and 1.0.
   * Higher score = stronger preference.
   * Example: { "INDIAN": 0.9, "CHINESE": 0.3, "PIZZA": 0.7 }
   */
  @Column({ name: 'cuisine_scores', type: 'jsonb', default: {} })
  cuisineScores: CuisineScores;

  /**
   * Aggregated count of orders by cuisine for scoring.
   */
  @Column({ name: 'cuisine_order_counts', type: 'jsonb', default: {} })
  cuisineOrderCounts: Record<string, number>;

  /**
   * Most frequently ordered dish IDs (capped at 50).
   */
  @Column({ name: 'top_dishes', type: 'text', array: true, default: [] })
  topDishes: string[];

  /**
   * Dietary patterns detected from order history.
   */
  @Column({ name: 'detected_preferences', type: 'text', array: true, default: [] })
  detectedPreferences: string[];

  @Column({ name: 'total_orders_analyzed', default: 0 })
  totalOrdersAnalyzed: number;

  @UpdateDateColumn({ name: 'last_updated_at', type: 'timestamptz' })
  lastUpdatedAt: Date;
}
