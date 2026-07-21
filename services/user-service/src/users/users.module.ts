import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { UsersController, DriversController } from './users.controller';
import { UsersService } from './users.service';
import { UserEventsConsumer } from './kafka/user-events.consumer';
import { UserProfile } from './entities/user-profile.entity';
import { CustomerProfile } from './entities/customer-profile.entity';
import { DeliveryAddress } from './entities/delivery-address.entity';
import { FavoriteRestaurant } from './entities/favorite-restaurant.entity';
import { AiTasteProfile } from './entities/ai-taste-profile.entity';
import { DriverProfile } from './entities/driver-profile.entity';
import { JwtStrategy } from '../shared/strategies/jwt.strategy';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    TypeOrmModule.forFeature([
      UserProfile,
      CustomerProfile,
      DeliveryAddress,
      FavoriteRestaurant,
      AiTasteProfile,
      DriverProfile,
    ]),
  ],
  controllers: [UsersController, DriversController],
  providers: [
    UsersService,
    UserEventsConsumer,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [UsersService],
})
export class UsersModule {}
