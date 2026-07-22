import {
  IsOptional,
  IsString,
  IsNumber,
  IsBoolean,
  Min,
  Max,
  IsIn,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';

export class SearchRestaurantsDto {
  @ApiPropertyOptional({ example: 'biryani', description: 'Full-text search query' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ example: 12.9716, description: 'Latitude for geo search' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  lat?: number;

  @ApiPropertyOptional({ example: 77.5946, description: 'Longitude for geo search' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  lng?: number;

  @ApiPropertyOptional({ example: 5, description: 'Search radius in km (default 10)' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  @Type(() => Number)
  radius?: number;

  @ApiPropertyOptional({ example: 'INDIAN', description: 'Filter by cuisine type' })
  @IsOptional()
  @IsString()
  cuisine?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isVeg?: boolean;

  @ApiPropertyOptional({ example: 50, description: 'Maximum delivery fee in ₹' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  maxDeliveryFee?: number;

  @ApiPropertyOptional({ example: 4.0, description: 'Minimum average rating' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  minRating?: number;

  @ApiPropertyOptional({ example: true, description: 'Show only currently open restaurants' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isOpen?: boolean;

  @ApiPropertyOptional({
    example: 'rating',
    enum: ['relevance', 'distance', 'rating', 'delivery_time'],
  })
  @IsOptional()
  @IsIn(['relevance', 'distance', 'rating', 'delivery_time'])
  sortBy?: 'relevance' | 'distance' | 'rating' | 'delivery_time';

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  @Type(() => Number)
  limit?: number;
}
