import {
  Entity,
  PrimaryColumn,
  Column,
  OneToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserProfile } from './user-profile.entity';

export type VehicleType = 'BIKE' | 'SCOOTER' | 'CAR' | 'BICYCLE';

@Entity('driver_profiles')
export class DriverProfile {
  @PrimaryColumn('uuid')
  id: string;

  @OneToOne(() => UserProfile)
  @JoinColumn({ name: 'id' })
  userProfile: UserProfile;

  @Column({
    name: 'vehicle_type',
    type: 'enum',
    enum: ['BIKE', 'SCOOTER', 'CAR', 'BICYCLE'],
    nullable: true,
  })
  vehicleType: VehicleType | null;

  @Column({ name: 'vehicle_number', length: 20, nullable: true })
  vehicleNumber: string | null;

  @Column({ name: 'vehicle_color', length: 50, nullable: true })
  vehicleColor: string | null;

  @Column({ name: 'is_available', default: false })
  isAvailable: boolean;

  /** Current GPS latitude — updated in real time */
  @Column({
    name: 'current_lat',
    type: 'decimal',
    precision: 10,
    scale: 8,
    nullable: true,
  })
  currentLat: number | null;

  /** Current GPS longitude — updated in real time */
  @Column({
    name: 'current_lng',
    type: 'decimal',
    precision: 11,
    scale: 8,
    nullable: true,
  })
  currentLng: number | null;

  @Column({ name: 'total_deliveries', default: 0 })
  totalDeliveries: number;

  @Column({
    name: 'average_rating',
    type: 'decimal',
    precision: 3,
    scale: 2,
    default: 0,
  })
  averageRating: number;

  @Column({ name: 'total_ratings', default: 0 })
  totalRatings: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
