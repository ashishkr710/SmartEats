import { Controller, Get, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { DeliveriesService } from './deliveries.service';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import { JwtPayload } from '../shared/interfaces/jwt-payload.interface';
import { UpdateDeliveryStatusDto } from './dto/delivery.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('deliveries')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1')
export class DeliveriesController {
  constructor(private readonly deliveriesService: DeliveriesService) {}

  @Get('deliveries/:id')
  getDelivery(@Param('id') id: string) {
    return this.deliveriesService.findById(id);
  }

  @Get('deliveries/:id/location')
  getDeliveryLocation(@Param('id') id: string) {
    return this.deliveriesService.getLatestLocation(id);
  }

  @Get('driver/deliveries')
  @Roles('DRIVER')
  getDriverDeliveries(@CurrentUser() user: JwtPayload) {
    return this.deliveriesService.getDriverDeliveries(user.sub);
  }

  @Patch('driver/deliveries/:id/status')
  @Roles('DRIVER')
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateDeliveryStatusDto,
  ) {
    return this.deliveriesService.updateStatus(id, user.sub, dto.status);
  }
}
