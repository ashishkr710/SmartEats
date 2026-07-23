import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Coupon, DiscountType } from './entities/coupon.entity';
import { Logger } from '../shared/logger/logger.service';

@Injectable()
export class CouponsService {
  constructor(
    @InjectRepository(Coupon)
    private readonly couponRepo: Repository<Coupon>,
    private readonly logger: Logger,
  ) {}

  /**
   * Validates a coupon code against the order subtotal.
   * Returns the calculated discount amount.
   * Throws BadRequestException if the coupon is invalid, expired, or doesn't meet minimums.
   */
  async validate(code: string, subtotal: number): Promise<number> {
    const coupon = await this.couponRepo.findOne({
      where: { code: code.toUpperCase(), isActive: true },
    });

    if (!coupon) {
      throw new NotFoundException(`Coupon "${code}" does not exist or is no longer active.`);
    }

    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      throw new BadRequestException(`Coupon "${code}" has expired.`);
    }

    if (coupon.usesRemaining !== null && coupon.usesRemaining <= 0) {
      throw new BadRequestException(`Coupon "${code}" has no remaining uses.`);
    }

    if (subtotal < Number(coupon.minOrderAmount)) {
      throw new BadRequestException(
        `Coupon "${code}" requires a minimum order of ₹${coupon.minOrderAmount}.`,
      );
    }

    let discount = 0;
    if (coupon.discountType === DiscountType.PERCENTAGE) {
      discount = (subtotal * Number(coupon.discountValue)) / 100;
      if (coupon.maxDiscount !== null) {
        discount = Math.min(discount, Number(coupon.maxDiscount));
      }
    } else {
      discount = Number(coupon.discountValue);
    }

    return Math.min(discount, subtotal); // Never discount more than the total
  }

  /**
   * Decrements the usage count of a coupon atomically.
   * Called after a successful order placement.
   */
  async consume(code: string): Promise<void> {
    await this.couponRepo
      .createQueryBuilder()
      .update(Coupon)
      .set({ usesRemaining: () => '"uses_remaining" - 1' })
      .where('code = :code AND uses_remaining > 0', { code })
      .execute();
  }

  async findAll(): Promise<Coupon[]> {
    return this.couponRepo.find({ order: { createdAt: 'DESC' } });
  }
}
