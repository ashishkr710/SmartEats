import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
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
} from '@nestjs/swagger';
import { CartService } from './cart.service';
import { CouponsService } from '../coupons/coupons.service';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import type { JwtPayload } from '../shared/interfaces/jwt-payload.interface';
import { CartItemInputDto, UpdateCartItemDto, ApplyCouponDto } from './dto/cart.dto';

@ApiTags('cart')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'cart', version: '1' })
export class CartController {
  constructor(
    private readonly cartService: CartService,
    private readonly couponsService: CouponsService,
  ) {}

  @Get()
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Get current cart' })
  async getCart(@CurrentUser() user: JwtPayload) {
    return this.cartService.getCart(user.sub);
  }

  @Post('items')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Add an item to cart' })
  @ApiResponse({ status: 201, description: 'Item added' })
  async addItem(@CurrentUser() user: JwtPayload, @Body() dto: CartItemInputDto) {
    return this.cartService.addItem(user.sub, dto);
  }

  @Patch('items/:menuItemId')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Update item quantity (0 = remove)' })
  async updateItem(
    @CurrentUser() user: JwtPayload,
    @Param('menuItemId', ParseUUIDPipe) menuItemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItem(user.sub, menuItemId, dto);
  }

  @Delete('items/:menuItemId')
  @Roles('CUSTOMER')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove item from cart' })
  async removeItem(
    @CurrentUser() user: JwtPayload,
    @Param('menuItemId', ParseUUIDPipe) menuItemId: string,
  ) {
    await this.cartService.removeItem(user.sub, menuItemId);
  }

  @Delete()
  @Roles('CUSTOMER')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Clear the entire cart' })
  async clearCart(@CurrentUser() user: JwtPayload) {
    await this.cartService.clearCart(user.sub);
  }

  @Post('apply-coupon')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Apply a coupon code to cart' })
  async applyCoupon(@CurrentUser() user: JwtPayload, @Body() dto: ApplyCouponDto) {
    const cart = await this.cartService.getCart(user.sub);
    const subtotal = this.cartService.getSubtotal(cart);
    const discount = await this.couponsService.validate(dto.code, subtotal);
    return this.cartService.applyCoupon(user.sub, dto.code, discount);
  }
}
