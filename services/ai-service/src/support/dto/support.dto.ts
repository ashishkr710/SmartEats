import { IsString, MaxLength, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SupportChatDto {
  @ApiProperty({ example: 'Where is my order?' })
  @IsString()
  @MaxLength(1000)
  message: string;

  @ApiProperty({ required: false, description: 'Optional current order ID for context' })
  @IsOptional()
  @IsString()
  orderId?: string;
}

export interface SupportChatResponse {
  reply: string;
  conversationId: string;
  timestamp: string;
}
