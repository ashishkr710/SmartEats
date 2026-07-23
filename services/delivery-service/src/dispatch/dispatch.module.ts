import { Module } from '@nestjs/common';
import { DispatchService } from './dispatch.service';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { GatewayModule } from '../gateway/gateway.module';

@Module({
  imports: [DeliveriesModule, GatewayModule],
  providers: [DispatchService],
  exports: [DispatchService],
})
export class DispatchModule {}
