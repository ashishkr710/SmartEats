import { IsString, IsEnum, IsNumber, IsOptional } from 'class-validator';
import { VehicleType } from '../entities/driver-profile.entity';

export class UpdateDriverStatusDto {
  @IsEnum(['ONLINE', 'OFFLINE'])
  status: 'ONLINE' | 'OFFLINE';

  @IsNumber()
  @IsOptional()
  latitude?: number;

  @IsNumber()
  @IsOptional()
  longitude?: number;

  @IsString()
  @IsOptional()
  city?: string;
}
