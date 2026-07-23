import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DeliveryGateway } from './delivery.gateway';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { DriversModule } from '../drivers/drivers.module';

@Module({
  imports: [JwtModule.register({}), DeliveriesModule, DriversModule],
  providers: [DeliveryGateway],
  exports: [DeliveryGateway],
})
export class GatewayModule {}
