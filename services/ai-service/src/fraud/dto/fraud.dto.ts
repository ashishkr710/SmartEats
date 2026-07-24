import { IsString, IsNumber, IsOptional, IsArray, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class FraudCheckDto {
  @ApiProperty()
  @IsString()
  orderId: string;

  @ApiProperty()
  @IsString()
  customerId: string;

  @ApiProperty()
  @IsNumber()
  totalAmount: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  customerAge?: number; // Account age in days

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  totalPastOrders?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  itemIds?: string[];
}

export type FraudAction = 'ALLOW' | 'REVIEW' | 'BLOCK';

export interface FraudCheckResult {
  orderId: string;
  fraudScore: number; // 0.0 - 1.0
  action: FraudAction;
  reasons: string[];
  processingTimeMs: number;
}
