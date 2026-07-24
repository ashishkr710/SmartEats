import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('notifications')
@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get notification delivery stats' })
  getStats() {
    return this.notificationsService.getStats();
  }

  @Get('user/:userId/logs')
  @ApiOperation({ summary: 'Get notification logs for a user' })
  getLogs(@Param('userId') userId: string) {
    return this.notificationsService.getLogs(userId);
  }
}
