import { Controller, Get, Patch, Body, UseGuards, Request } from '@nestjs/common';
import { DriversService } from './drivers.service';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import { JwtPayload } from '../shared/interfaces/jwt-payload.interface';
import { UpdateDriverStatusDto } from './dto/driver.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('drivers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/driver')
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get('profile')
  @Roles('DRIVER')
  getProfile(@CurrentUser() user: JwtPayload) {
    return this.driversService.getProfile(user.sub);
  }

  @Patch('status')
  @Roles('DRIVER')
  async updateStatus(@CurrentUser() user: JwtPayload, @Body() dto: UpdateDriverStatusDto) {
    await this.driversService.updateStatus(user.sub, dto);
    return { success: true, status: dto.status };
  }
}
