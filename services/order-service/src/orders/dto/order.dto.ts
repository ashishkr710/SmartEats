import {
  IsString,
  IsNumber,
  IsOptional,
  IsUUID,
  ValidateNested,
  IsObject,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class DeliveryAddressDto {
  @ApiProperty()
  @IsString()
  addressLine1!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  addressLine2?: string;

  @ApiProperty()
  @IsString()
  city!: string;

  @ApiProperty()
  @IsString()
  state!: string;

  @ApiProperty()
  @IsString()
  postalCode!: string;

  @ApiProperty({ description: 'Delivery latitude' })
  @IsNumber()
  latitude!: number;

  @ApiProperty({ description: 'Delivery longitude' })
  @IsNumber()
  longitude!: number;
}

export class CheckoutDto {
  @ApiProperty({ description: 'Idempotency key to prevent duplicate orders' })
  @IsString()
  idempotencyKey!: string;

  @ApiProperty({ type: DeliveryAddressDto, description: 'Delivery address' })
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  @IsObject()
  deliveryAddress!: DeliveryAddressDto;

  @ApiPropertyOptional({ description: 'Coupon code to apply' })
  @IsOptional()
  @IsString()
  couponCode?: string;

  @ApiPropertyOptional({ description: 'Special instructions for the restaurant' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  specialInstructions?: string;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ description: 'New status for the order' })
  @IsString()
  status!: string;

  @ApiPropertyOptional({ description: 'Notes for status change' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class CancelOrderDto {
  @ApiProperty({ description: 'Reason for cancellation' })
  @IsString()
  @MaxLength(500)
  reason!: string;
}

export class ListOrdersDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsNumber()
  page?: number = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @IsNumber()
  limit?: number = 10;
}
