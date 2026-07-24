import { Injectable } from '@nestjs/common';
import { AIProvider, ChatMessage, ChatOptions, ChatResponse } from './ai-provider.interface';
import { Logger } from '../shared/logger/logger.service';

/**
 * MockAIProvider — returns realistic mock responses without calling any external APIs.
 * Use this for development/testing by setting AI_PROVIDER=mock in .env.
 * Swap to OpenAIProvider by setting AI_PROVIDER=openai and providing OPENAI_API_KEY.
 */
@Injectable()
export class MockAIProvider implements AIProvider {
  constructor(private readonly logger: Logger) {}

  async chat(messages: ChatMessage[], _options?: ChatOptions): Promise<ChatResponse> {
    this.logger.debug(`MockAIProvider: handling ${messages.length} message conversation`, 'MockAIProvider');

    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';

    // Route to appropriate mock response based on context
    if (lastUserMessage.includes('FRAUD_CHECK')) {
      return { content: JSON.stringify({ fraudScore: 0.12, action: 'ALLOW', reasons: [] }) };
    }

    if (lastUserMessage.includes('NL_SEARCH')) {
      return {
        content: JSON.stringify({
          cuisine: 'indian',
          dietary: 'vegetarian',
          maxPrice: 400,
          keywords: ['paneer', 'spicy'],
          minRating: 4.0,
        }),
      };
    }

    if (lastUserMessage.includes('RECOMMENDATIONS')) {
      return {
        content: JSON.stringify([
          { menuItemId: 'item-001', name: 'Paneer Butter Masala', reason: 'Based on your preference for vegetarian North Indian food', score: 0.95 },
          { menuItemId: 'item-002', name: 'Dal Makhani', reason: 'Trending in your area and matches your taste profile', score: 0.88 },
          { menuItemId: 'item-003', name: 'Garlic Naan', reason: 'Perfect complement to your main dishes', score: 0.82 },
        ]),
      };
    }

    // Support chat fallback
    return {
      content: 'Hello! I\'m SmartEats support. How can I help you with your order today?',
      usage: { promptTokens: 100, completionTokens: 20, totalTokens: 120 },
    };
  }

  async embed(_text: string): Promise<number[]> {
    // Return a stable mock 1536-dim embedding (values normalized)
    return Array.from({ length: 1536 }, (_, i) => Math.sin(i) * 0.01);
  }

  async *chatStream(messages: ChatMessage[], options?: ChatOptions): AsyncIterable<string> {
    const response = await this.chat(messages, options);
    for (const word of response.content.split(' ')) {
      yield word + ' ';
      await new Promise((r) => setTimeout(r, 10));
    }
  }
}
