import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { UserProfile } from './entities/user-profile.entity';
import { CustomerProfile } from './entities/customer-profile.entity';
import { DeliveryAddress } from './entities/delivery-address.entity';
import { FavoriteRestaurant } from './entities/favorite-restaurant.entity';
import { AiTasteProfile } from './entities/ai-taste-profile.entity';
import { DriverProfile } from './entities/driver-profile.entity';
import type { UpdateProfileDto } from './dto/update-profile.dto';
import type { CreateAddressDto } from './dto/create-address.dto';
import type { UpdateAddressDto } from './dto/update-address.dto';
import type { UpdateDriverStatusDto, UpdateDriverProfileDto } from './dto/update-driver.dto';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserProfile)
    private readonly userProfileRepo: Repository<UserProfile>,
    @InjectRepository(CustomerProfile)
    private readonly customerProfileRepo: Repository<CustomerProfile>,
    @InjectRepository(DeliveryAddress)
    private readonly addressRepo: Repository<DeliveryAddress>,
    @InjectRepository(FavoriteRestaurant)
    private readonly favoriteRepo: Repository<FavoriteRestaurant>,
    @InjectRepository(AiTasteProfile)
    private readonly aiProfileRepo: Repository<AiTasteProfile>,
    @InjectRepository(DriverProfile)
    private readonly driverProfileRepo: Repository<DriverProfile>,
    private readonly kafkaService: KafkaService,
    private readonly logger: Logger,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Create Profile (called by Kafka consumer) ─────────────────────────────

  async createProfileFromEvent(data: {
    id: string;
    email: string;
    role: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  }): Promise<void> {
    const existingProfile = await this.userProfileRepo.findOne({ where: { id: data.id } });
    if (existingProfile) {
      this.logger.warn(`Profile already exists for user ${data.id}`, 'UsersService');
      return;
    }

    // Use a transaction so profile + role-specific record are atomic
    await this.dataSource.transaction(async (manager) => {
      const profile = manager.create(UserProfile, {
        id: data.id,
        email: data.email,
        role: data.role as UserProfile['role'],
        firstName: data.firstName ?? 'User',
        lastName: data.lastName ?? null,
        phone: data.phone ?? null,
      });
      await manager.save(UserProfile, profile);

      // Create role-specific extension
      if (data.role === 'CUSTOMER') {
        const customerProfile = manager.create(CustomerProfile, { id: data.id });
        await manager.save(CustomerProfile, customerProfile);

        // Initialize AI taste profile
        const aiProfile = manager.create(AiTasteProfile, { customerId: data.id });
        await manager.save(AiTasteProfile, aiProfile);
      } else if (data.role === 'DRIVER') {
        const driverProfile = manager.create(DriverProfile, { id: data.id });
        await manager.save(DriverProfile, driverProfile);
      }
    });

    this.logger.log(`Profile created for user ${data.id} (role: ${data.role})`, 'UsersService');
  }

  // ─── Get My Profile ─────────────────────────────────────────────────────────

  async getMyProfile(userId: string): Promise<UserProfile> {
    const profile = await this.userProfileRepo.findOne({ where: { id: userId } });
    if (!profile) {
      throw new NotFoundException('User profile not found.');
    }
    return profile;
  }

  // ─── Get Any Profile (Admin only) ──────────────────────────────────────────

  async getProfileById(id: string): Promise<UserProfile> {
    const profile = await this.userProfileRepo.findOne({ where: { id } });
    if (!profile) {
      throw new NotFoundException('User profile not found.');
    }
    return profile;
  }

  // ─── Update My Profile ──────────────────────────────────────────────────────

  async updateMyProfile(userId: string, dto: UpdateProfileDto): Promise<UserProfile> {
    const profile = await this.getMyProfile(userId);

    const updated = Object.assign(profile, {
      ...(dto.firstName !== undefined && { firstName: dto.firstName }),
      ...(dto.lastName !== undefined && { lastName: dto.lastName }),
      ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
      ...(dto.phone !== undefined && { phone: dto.phone }),
      ...(dto.notificationPreferences !== undefined && {
        notificationPreferences: {
          ...profile.notificationPreferences,
          ...dto.notificationPreferences,
        },
      }),
    });

    const saved = await this.userProfileRepo.save(updated);

    // Publish update event for downstream services
    await this.kafkaService.publish('user.updated', {
      userId,
      changes: dto,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Profile updated for user ${userId}`, 'UsersService');
    return saved;
  }

  // ─── Admin: Update User Status ─────────────────────────────────────────────

  async updateUserStatus(id: string, isActive: boolean): Promise<UserProfile> {
    const profile = await this.getProfileById(id);
    profile.isActive = isActive;
    return this.userProfileRepo.save(profile);
  }

  // ─── Delivery Addresses ─────────────────────────────────────────────────────

  async getAddresses(userId: string): Promise<DeliveryAddress[]> {
    return this.addressRepo.find({
      where: { customerId: userId },
      order: { isDefault: 'DESC', createdAt: 'DESC' },
    });
  }

  async addAddress(userId: string, dto: CreateAddressDto): Promise<DeliveryAddress> {
    // If this is set as default, unset all other defaults first
    if (dto.isDefault) {
      await this.addressRepo.update({ customerId: userId }, { isDefault: false });
    }

    // If this is the first address, make it default automatically
    const count = await this.addressRepo.count({ where: { customerId: userId } });
    const isDefault = dto.isDefault ?? count === 0;

    const address = this.addressRepo.create({
      ...dto,
      customerId: userId,
      isDefault,
      label: dto.label ?? 'Home',
      country: dto.country ?? 'IN',
    });

    return this.addressRepo.save(address);
  }

  async updateAddress(
    userId: string,
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<DeliveryAddress> {
    const address = await this.addressRepo.findOne({
      where: { id: addressId, customerId: userId },
    });

    if (!address) {
      throw new NotFoundException('Address not found.');
    }

    if (dto.isDefault) {
      await this.addressRepo.update({ customerId: userId }, { isDefault: false });
    }

    return this.addressRepo.save({ ...address, ...dto });
  }

  async deleteAddress(userId: string, addressId: string): Promise<void> {
    const address = await this.addressRepo.findOne({
      where: { id: addressId, customerId: userId },
    });

    if (!address) {
      throw new NotFoundException('Address not found.');
    }

    await this.addressRepo.remove(address);

    // If we deleted the default address, make another one default
    if (address.isDefault) {
      const firstAddress = await this.addressRepo.findOne({
        where: { customerId: userId },
        order: { createdAt: 'ASC' },
      });
      if (firstAddress) {
        firstAddress.isDefault = true;
        await this.addressRepo.save(firstAddress);
      }
    }
  }

  // ─── Favorite Restaurants ───────────────────────────────────────────────────

  async getFavorites(userId: string): Promise<FavoriteRestaurant[]> {
    return this.favoriteRepo.find({
      where: { customerId: userId },
      order: { createdAt: 'DESC' },
    });
  }

  async addFavorite(userId: string, restaurantId: string): Promise<FavoriteRestaurant> {
    const existing = await this.favoriteRepo.findOne({
      where: { customerId: userId, restaurantId },
    });

    if (existing) {
      throw new ConflictException('Restaurant is already in favorites.');
    }

    const favorite = this.favoriteRepo.create({ customerId: userId, restaurantId });
    return this.favoriteRepo.save(favorite);
  }

  async removeFavorite(userId: string, restaurantId: string): Promise<void> {
    const favorite = await this.favoriteRepo.findOne({
      where: { customerId: userId, restaurantId },
    });

    if (!favorite) {
      throw new NotFoundException('Restaurant not found in favorites.');
    }

    await this.favoriteRepo.remove(favorite);
  }

  // ─── AI Taste Profile ───────────────────────────────────────────────────────

  async getAiTasteProfile(userId: string): Promise<AiTasteProfile> {
    const profile = await this.aiProfileRepo.findOne({ where: { customerId: userId } });
    if (!profile) {
      throw new NotFoundException('AI taste profile not found.');
    }
    return profile;
  }

  /**
   * Update AI taste profile when an order is delivered.
   * Called by Kafka consumer when `order.delivered` event arrives.
   */
  async updateAiTasteProfile(data: {
    customerId: string;
    cuisineType: string;
    dishIds: string[];
  }): Promise<void> {
    let profile = await this.aiProfileRepo.findOne({ where: { customerId: data.customerId } });

    if (!profile) {
      this.logger.warn(`AI profile not found for customer ${data.customerId}`, 'UsersService');
      return;
    }

    // Update cuisine order counts
    const counts = { ...profile.cuisineOrderCounts };
    counts[data.cuisineType] = (counts[data.cuisineType] ?? 0) + 1;
    profile.cuisineOrderCounts = counts;

    // Recalculate cuisine scores (normalized 0-1 based on order frequency)
    const totalOrders = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const scores: Record<string, number> = {};
    for (const [cuisine, count] of Object.entries(counts)) {
      scores[cuisine] = Math.min(count / totalOrders, 1.0);
    }
    profile.cuisineScores = scores;

    // Update top dishes (keep most recent 50)
    const allDishes = [...profile.topDishes, ...data.dishIds];
    profile.topDishes = [...new Set(allDishes)].slice(-50);

    profile.totalOrdersAnalyzed += 1;

    await this.aiProfileRepo.save(profile);
    this.logger.debug(`AI profile updated for customer ${data.customerId}`, 'UsersService');
  }

  // ─── Driver Operations ──────────────────────────────────────────────────────

  async getDriverStatus(userId: string): Promise<DriverProfile> {
    const profile = await this.driverProfileRepo.findOne({ where: { id: userId } });
    if (!profile) {
      throw new NotFoundException('Driver profile not found.');
    }
    return profile;
  }

  async updateDriverStatus(userId: string, dto: UpdateDriverStatusDto): Promise<DriverProfile> {
    const profile = await this.getDriverStatus(userId);

    return this.driverProfileRepo.save({
      ...profile,
      ...(dto.isAvailable !== undefined && { isAvailable: dto.isAvailable }),
      ...(dto.currentLat !== undefined && { currentLat: dto.currentLat }),
      ...(dto.currentLng !== undefined && { currentLng: dto.currentLng }),
    });
  }

  async updateDriverProfile(userId: string, dto: UpdateDriverProfileDto): Promise<DriverProfile> {
    const profile = await this.getDriverStatus(userId);
    return this.driverProfileRepo.save({ ...profile, ...dto });
  }
}
