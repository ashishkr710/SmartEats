import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import type { JwtPayload } from '../shared/interfaces/jwt-payload.interface';
import { CheckoutDto, UpdateOrderStatusDto, CancelOrderDto, ListOrdersDto } from './dto/order.dto';

@ApiTags('orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ─── Customer endpoints ───────────────────────────────────────────────────

  @Post('checkout')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Place an order (checkout from cart)' })
  @ApiHeader({ name: 'X-Idempotency-Key', description: 'Unique key to prevent duplicate orders', required: true })
  @ApiResponse({ status: 201, description: 'Order placed' })
  async checkout(@CurrentUser() user: JwtPayload, @Body() dto: CheckoutDto) {
    return this.ordersService.checkout(user.sub, dto);
  }

  @Get()
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'List my orders' })
  async listMyOrders(@CurrentUser() user: JwtPayload, @Query() query: ListOrdersDto) {
    return this.ordersService.listOrders(user.sub, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order details' })
  async getOrder(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ordersService.findById(id, user.sub, user.role);
  }

  @Post(':id/cancel')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Cancel an order (PENDING or CONFIRMED only)' })
  async cancelOrder(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.ordersService.cancelOrder(id, user.sub, dto);
  }
}

@ApiTags('restaurant-orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'restaurant/orders', version: '1' })
export class RestaurantOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiOperation({ summary: 'List incoming orders for restaurant' })
  async listRestaurantOrders(
    @CurrentUser() user: JwtPayload,
    @Query() query: ListOrdersDto,
  ) {
    return this.ordersService.listRestaurantOrders(user.sub, query);
  }

  @Patch(':id/status')
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiOperation({ summary: 'Update order status (Accept / Reject / Preparing / Ready)' })
  async updateOrderStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, user.sub, user.role, dto);
  }
}
