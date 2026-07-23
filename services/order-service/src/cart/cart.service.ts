import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../shared/redis/redis.service';
import { Logger } from '../shared/logger/logger.service';
import type { CartItemInputDto, UpdateCartItemDto } from './dto/cart.dto';

export interface CartItem {
  menuItemId: string;
  restaurantId: string;
  name: string;
  price: number;
  quantity: number;
  specialInstructions?: string;
  addedAt: string;
}

export interface Cart {
  customerId: string;
  restaurantId: string | null;
  items: CartItem[];
  couponCode: string | null;
  discountAmount: number;
  updatedAt: string;
}

@Injectable()
export class CartService {
  private readonly cartTtl: number;

  constructor(
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {
    this.cartTtl = this.configService.get<number>('redis.cartTtl') ?? 1800;
  }

  private cartKey(customerId: string): string {
    return `cart:${customerId}`;
  }

  async getCart(customerId: string): Promise<Cart> {
    const cart = await this.redisService.getJson<Cart>(this.cartKey(customerId));
    return (
      cart ?? {
        customerId,
        restaurantId: null,
        items: [],
        couponCode: null,
        discountAmount: 0,
        updatedAt: new Date().toISOString(),
      }
    );
  }

  async addItem(customerId: string, dto: CartItemInputDto): Promise<Cart> {
    const cart = await this.getCart(customerId);

    // Enforce single-restaurant constraint
    if (cart.restaurantId && cart.restaurantId !== dto.restaurantId) {
      throw new ConflictException(
        'Your cart contains items from a different restaurant. Clear your cart before adding items from a new restaurant.',
      );
    }

    const existingIndex = cart.items.findIndex((i) => i.menuItemId === dto.menuItemId);

    if (existingIndex >= 0) {
      cart.items[existingIndex].quantity += dto.quantity;
      if (dto.specialInstructions !== undefined) {
        cart.items[existingIndex].specialInstructions = dto.specialInstructions;
      }
    } else {
      cart.items.push({
        menuItemId: dto.menuItemId,
        restaurantId: dto.restaurantId,
        name: dto.name,
        price: dto.price,
        quantity: dto.quantity,
        specialInstructions: dto.specialInstructions,
        addedAt: new Date().toISOString(),
      });
    }

    cart.restaurantId = dto.restaurantId;
    cart.updatedAt = new Date().toISOString();

    await this.redisService.setJson(this.cartKey(customerId), cart, this.cartTtl);
    this.logger.debug(`Cart updated for customer ${customerId}`, 'CartService');
    return cart;
  }

  async updateItem(customerId: string, menuItemId: string, dto: UpdateCartItemDto): Promise<Cart> {
    const cart = await this.getCart(customerId);

    const index = cart.items.findIndex((i) => i.menuItemId === menuItemId);
    if (index < 0) {
      throw new NotFoundException(`Item ${menuItemId} not found in cart`);
    }

    if (dto.quantity === 0) {
      cart.items.splice(index, 1);
    } else {
      cart.items[index].quantity = dto.quantity;
    }

    // If cart is now empty, reset restaurant
    if (cart.items.length === 0) {
      cart.restaurantId = null;
      cart.couponCode = null;
      cart.discountAmount = 0;
    }

    cart.updatedAt = new Date().toISOString();
    await this.redisService.setJson(this.cartKey(customerId), cart, this.cartTtl);
    return cart;
  }

  async removeItem(customerId: string, menuItemId: string): Promise<Cart> {
    return this.updateItem(customerId, menuItemId, { quantity: 0 });
  }

  async clearCart(customerId: string): Promise<void> {
    await this.redisService.del(this.cartKey(customerId));
    this.logger.debug(`Cart cleared for customer ${customerId}`, 'CartService');
  }

  async applyCoupon(customerId: string, couponCode: string, discountAmount: number): Promise<Cart> {
    const cart = await this.getCart(customerId);

    if (cart.items.length === 0) {
      throw new BadRequestException('Cannot apply coupon to an empty cart');
    }

    cart.couponCode = couponCode;
    cart.discountAmount = discountAmount;
    cart.updatedAt = new Date().toISOString();
    await this.redisService.setJson(this.cartKey(customerId), cart, this.cartTtl);
    return cart;
  }

  getSubtotal(cart: Cart): number {
    return cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }
}
