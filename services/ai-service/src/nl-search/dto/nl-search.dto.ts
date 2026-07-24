import { IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class NlSearchDto {
  @ApiProperty({ example: 'spicy vegetarian pizza under 400 rupees near me' })
  @IsString()
  @MaxLength(500)
  query: string;
}

export interface NlSearchResult {
  cuisine?: string;
  dietary?: string;
  maxPrice?: number;
  minRating?: number;
  keywords?: string[];
  geoRadius?: number;
  originalQuery: string;
}
