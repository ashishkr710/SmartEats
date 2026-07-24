import { IsString, IsArray, ValidateNested, IsNumber, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class OrderHistoryItemDto {
  @ApiProperty()
  @IsString()
  menuItemId: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  cuisine: string;

  @ApiProperty()
  @IsNumber()
  price: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  dietary?: string;
}

export class GetRecommendationsDto {
  @ApiProperty({ type: [OrderHistoryItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderHistoryItemDto)
  orderHistory: OrderHistoryItemDto[];

  @ApiProperty({ required: false, example: 'bengaluru' })
  @IsOptional()
  @IsString()
  city?: string;
}

export interface RecommendationItem {
  menuItemId: string;
  name: string;
  reason: string;
  score: number;
}
