import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
} from 'typeorm';
import type { CustomerProfile } from './customer-profile.entity';
import type { DriverProfile } from './driver-profile.entity';

export type UserRole = 'CUSTOMER' | 'DRIVER' | 'RESTAURANT_OWNER' | 'ADMIN';

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  orderUpdates: boolean;
  promotions: boolean;
  newsletters: boolean;
}

@Entity('user_profiles')
export class UserProfile {
  /**
   * Same UUID as the auth service's users_auth.id.
   * This service does NOT generate UUIDs — it receives them via Kafka.
   */
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'first_name', length: 100 })
  firstName: string;

  @Column({ name: 'last_name', length: 100, nullable: true })
  lastName: string | null;

  @Column({ name: 'avatar_url', length: 500, nullable: true })
  avatarUrl: string | null;

  @Column({ length: 255 })
  email: string;

  @Column({ length: 20, nullable: true })
  phone: string | null;

  @Column({
    type: 'enum',
    enum: ['CUSTOMER', 'DRIVER', 'RESTAURANT_OWNER', 'ADMIN'],
    default: 'CUSTOMER',
  })
  role: UserRole;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({
    name: 'notification_preferences',
    type: 'jsonb',
    default: {
      email: true,
      sms: true,
      push: true,
      orderUpdates: true,
      promotions: false,
      newsletters: false,
    },
  })
  notificationPreferences: NotificationPreferences;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // Virtual relations — loaded lazily
  customerProfile?: CustomerProfile;
  driverProfile?: DriverProfile;
}
