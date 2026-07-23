import {
  IsString,
  IsNumber,
  IsPositive,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
  ValidateNested,
  IsArray,
  IsObject,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CartItemInputDto {
  @ApiProperty({ description: 'Menu item ID' })
  @IsUUID()
  menuItemId!: string;

  @ApiProperty({ description: 'Restaurant ID' })
  @IsUUID()
  restaurantId!: string;

  @ApiProperty({ description: 'Item name (for display)' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Unit price' })
  @IsNumber()
  @IsPositive()
  price!: number;

  @ApiProperty({ description: 'Quantity to add', minimum: 1 })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiPropertyOptional({ description: 'Special instructions for this item' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  specialInstructions?: string;
}

export class UpdateCartItemDto {
  @ApiProperty({ description: 'New quantity (0 = remove item)' })
  @IsInt()
  @Min(0)
  quantity!: number;
}

export class ApplyCouponDto {
  @ApiProperty({ description: 'Coupon code to apply' })
  @IsString()
  code!: string;
}
