import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { OrdersController, RestaurantOrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { OrderSaga } from './saga/order.saga';
import { Order } from './entities/order.entity';
import { OrderStatusHistory } from './entities/order-status-history.entity';
import { OutboxEvent } from './entities/outbox-event.entity';
import { CartModule } from '../cart/cart.module';
import { CouponsModule } from '../coupons/coupons.module';
import { PaymentModule } from '../payment/payment.module';
import { JwtStrategy } from '../shared/strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    TypeOrmModule.forFeature([Order, OrderStatusHistory, OutboxEvent]),
    CartModule,
    CouponsModule,
    PaymentModule,
  ],
  controllers: [OrdersController, RestaurantOrdersController],
  providers: [OrdersService, OrderSaga, JwtStrategy],
  exports: [OrdersService],
})
export class OrdersModule {}
