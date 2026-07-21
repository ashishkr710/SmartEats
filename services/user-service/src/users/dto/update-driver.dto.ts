import { IsBoolean, IsOptional, IsNumber, Min, Max, IsEnum, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import type { VehicleType } from '../entities/driver-profile.entity';

export class UpdateDriverStatusDto {
  @ApiPropertyOptional({ example: true, description: 'Set driver online/offline' })
  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean;

  @ApiPropertyOptional({ example: 12.9352, description: 'Current GPS latitude' })
  @IsNumber()
  @IsOptional()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  currentLat?: number;

  @ApiPropertyOptional({ example: 77.6245, description: 'Current GPS longitude' })
  @IsNumber()
  @IsOptional()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  currentLng?: number;
}

export class UpdateDriverProfileDto {
  @ApiPropertyOptional({ enum: ['BIKE', 'SCOOTER', 'CAR', 'BICYCLE'] })
  @IsEnum(['BIKE', 'SCOOTER', 'CAR', 'BICYCLE'])
  @IsOptional()
  vehicleType?: VehicleType;

  @ApiPropertyOptional({ example: 'KA-01-AB-1234' })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  vehicleNumber?: string;

  @ApiPropertyOptional({ example: 'Red' })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  vehicleColor?: string;
}
