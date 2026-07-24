import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AI_PROVIDER, AIProvider, ChatMessage } from '../providers/ai-provider.interface';
import { Conversation, ConversationDocument, ConversationMessage } from './entities/conversation.schema';
import { SupportChatDto, SupportChatResponse } from './dto/support.dto';
import { Logger } from '../shared/logger/logger.service';

const SUPPORT_SYSTEM_PROMPT = `You are SmartEats Support AI — a friendly and helpful customer service agent for SmartEats, an Indian food delivery platform.

Your role:
- Help customers with order status queries, cancellations, and refunds
- Answer questions about delivery estimates and restaurant availability
- Resolve complaints politely and professionally
- Escalate to a human agent when needed (say "I'll connect you with our support team")

Rules:
- Be concise and friendly
- Respond in the same language the customer uses
- Never fabricate order statuses — say "I can check that for you" if you don't have real data
- For refunds, always say a human agent will process it within 24-48 hours`;

@Injectable()
export class SupportService {
  private readonly aiProvider: AIProvider;
  private readonly conversationModel: Model<ConversationDocument>;
  private readonly logger: Logger;

  constructor(
    @Inject(AI_PROVIDER) aiProvider: AIProvider,
    @InjectModel(Conversation.name) conversationModel: Model<ConversationDocument>,
    logger: Logger,
  ) {
    this.aiProvider = aiProvider;
    this.conversationModel = conversationModel;
    this.logger = logger;
  }

  async chat(userId: string, dto: SupportChatDto): Promise<SupportChatResponse> {
    this.logger.log(`Support chat from user ${userId}`, 'SupportService');

    // Load or create conversation
    let conversation = await this.conversationModel.findOne({ userId, type: 'support' }).sort({ createdAt: -1 });

    if (!conversation) {
      conversation = await this.conversationModel.create({
        userId,
        type: 'support',
        messages: [],
        ttl: new Date(),
      });
    }

    // Build context from last 10 messages
    const recentMessages = conversation.messages.slice(-10);
    const chatMessages: ChatMessage[] = [
      { role: 'system', content: SUPPORT_SYSTEM_PROMPT + (dto.orderId ? `\n\nCurrent order context: Order ID ${dto.orderId}` : '') },
      ...recentMessages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
      { role: 'user', content: dto.message },
    ];

    const response = await this.aiProvider.chat(chatMessages, { temperature: 0.7 });

    // Persist messages
    conversation.messages.push(
      { role: 'user', content: dto.message, timestamp: new Date() } as ConversationMessage,
      { role: 'assistant', content: response.content, timestamp: new Date() } as ConversationMessage,
    );
    conversation.ttl = new Date();
    await conversation.save();

    return {
      reply: response.content,
      conversationId: (conversation._id as any).toString(),
      timestamp: new Date().toISOString(),
    };
  }

  async getHistory(userId: string): Promise<ConversationMessage[]> {
    const conversation = await this.conversationModel
      .findOne({ userId, type: 'support' })
      .sort({ createdAt: -1 })
      .select('messages createdAt');

    return conversation?.messages ?? [];
  }
}
