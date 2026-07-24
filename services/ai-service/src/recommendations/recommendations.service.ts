import { Inject, Injectable } from '@nestjs/common';
import { AI_PROVIDER, AIProvider, ChatMessage } from '../providers/ai-provider.interface';
import { GetRecommendationsDto, RecommendationItem } from './dto/recommendations.dto';
import { Logger } from '../shared/logger/logger.service';

const SYSTEM_PROMPT = `You are a meal recommendation AI for SmartEats, a food delivery app in India.
Based on the user's order history, recommend dishes they would likely enjoy.

ALWAYS respond with a valid JSON array of exactly 3 recommendation objects in this format:
[
  { "menuItemId": "item-id-string", "name": "Dish Name", "reason": "Short explanation why", "score": 0.0-1.0 }
]
Use realistic Indian menu item names and IDs like "item-001", "item-002", etc.`;

@Injectable()
export class RecommendationsService {
  constructor(
    @Inject(AI_PROVIDER) private readonly aiProvider: AIProvider,
    private readonly logger: Logger,
  ) {}

  async getRecommendations(dto: GetRecommendationsDto): Promise<RecommendationItem[]> {
    this.logger.log(`Generating recommendations based on ${dto.orderHistory.length} past orders`, 'RecommendationsService');

    const historyContext = dto.orderHistory
      .map((item) => `${item.name} (${item.cuisine}, ₹${item.price})`)
      .join(', ');

    const messages: ChatMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `RECOMMENDATIONS: User's order history: ${historyContext}. City: ${dto.city ?? 'any'}. Please provide 3 personalized recommendations.`,
      },
    ];

    const response = await this.aiProvider.chat(messages, { temperature: 0.7 });

    try {
      return JSON.parse(response.content) as RecommendationItem[];
    } catch {
      this.logger.warn(`Failed to parse recommendations: ${response.content}`, 'RecommendationsService');
      return [];
    }
  }
}
