import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { JwtStrategy } from '../shared/strategies/jwt.strategy';
import { CouponsModule } from '../coupons/coupons.module';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    CouponsModule,
  ],
  controllers: [CartController],
  providers: [CartService, JwtStrategy],
  exports: [CartService],
})
export class CartModule {}
