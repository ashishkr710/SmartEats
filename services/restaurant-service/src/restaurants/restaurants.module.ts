import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { RestaurantsController, MenuItemsController, ReviewsController } from './restaurants.controller';
import { RestaurantsService } from './restaurants.service';
import { Restaurant } from './entities/restaurant.entity';
import { MenuCategory } from './entities/menu-category.entity';
import { MenuItem } from './entities/menu-item.entity';
import { RestaurantReview } from './entities/restaurant-review.entity';
import { JwtStrategy } from '../shared/strategies/jwt.strategy';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    TypeOrmModule.forFeature([
      Restaurant,
      MenuCategory,
      MenuItem,
      RestaurantReview,
    ]),
  ],
  controllers: [RestaurantsController, MenuItemsController, ReviewsController],
  providers: [
    RestaurantsService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [RestaurantsService],
})
export class RestaurantsModule {}
