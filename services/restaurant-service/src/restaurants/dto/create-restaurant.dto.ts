import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsArray,
  IsEmail,
  MaxLength,
  Min,
  Max,
  IsLatitude,
  IsLongitude,
  IsPhoneNumber,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateRestaurantDto {
  @ApiProperty({ example: 'The Spice Garden', description: 'Restaurant name' })
  @IsString()
  @MaxLength(200)
  name: string;

  @ApiPropertyOptional({ example: 'Authentic South Indian cuisine' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: ['INDIAN', 'SOUTH_INDIAN'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cuisineTypes?: string[];

  @ApiProperty({ example: '42 Brigade Road', description: 'Street address line 1' })
  @IsString()
  @MaxLength(255)
  addressLine1: string;

  @ApiPropertyOptional({ example: 'Near Metro Station' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  addressLine2?: string;

  @ApiProperty({ example: 'Bengaluru' })
  @IsString()
  @MaxLength(100)
  city: string;

  @ApiProperty({ example: 'Karnataka' })
  @IsString()
  @MaxLength(100)
  state: string;

  @ApiProperty({ example: '560001' })
  @IsString()
  @MaxLength(20)
  postalCode: string;

  @ApiProperty({ example: 12.9716 })
  @IsLatitude()
  @Type(() => Number)
  latitude: number;

  @ApiProperty({ example: 77.5946 })
  @IsLongitude()
  @Type(() => Number)
  longitude: number;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'info@spicegarden.in' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isVeg?: boolean;

  @ApiPropertyOptional({ example: 149.0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  minOrderAmount?: number;

  @ApiPropertyOptional({ example: 30.0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  deliveryFee?: number;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(120)
  @Type(() => Number)
  avgDeliveryTime?: number;

  @ApiPropertyOptional({ example: ['family', 'dine-in', 'takeaway'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
