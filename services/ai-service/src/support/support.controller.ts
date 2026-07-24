import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { SupportService } from './support.service';
import { SupportChatDto, SupportChatResponse } from './dto/support.dto';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConversationMessage } from './entities/conversation.schema';

interface UserPayload { sub: string }

@ApiTags('ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/ai/support')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @Post('chat')
  @ApiOperation({ summary: 'Chat with AI customer support' })
  async chat(
    @CurrentUser() user: UserPayload,
    @Body() dto: SupportChatDto,
  ): Promise<SupportChatResponse> {
    return this.supportService.chat(user.sub, dto);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get conversation history' })
  async getHistory(@CurrentUser() user: UserPayload): Promise<ConversationMessage[]> {
    return this.supportService.getHistory(user.sub);
  }
}
