import { Inject, Injectable } from '@nestjs/common';
import { AI_PROVIDER, AIProvider, ChatMessage } from '../providers/ai-provider.interface';
import { NlSearchDto, NlSearchResult } from './dto/nl-search.dto';
import { Logger } from '../shared/logger/logger.service';

const SYSTEM_PROMPT = `You are a food search assistant for SmartEats, a food delivery app.
Your job is to parse a natural language food search query and extract structured search parameters.

ALWAYS respond with valid JSON only in this exact format:
{
  "cuisine": "string or null",
  "dietary": "vegetarian|vegan|non-vegetarian|null",
  "maxPrice": "number or null (in INR)",
  "minRating": "number between 1-5 or null",
  "keywords": ["array", "of", "food", "keywords"],
  "geoRadius": "number in km, default 5"
}`;

@Injectable()
export class NlSearchService {
  constructor(
    @Inject(AI_PROVIDER) private readonly aiProvider: AIProvider,
    private readonly logger: Logger,
  ) {}

  async parseQuery(dto: NlSearchDto): Promise<NlSearchResult> {
    this.logger.log(`NL Search query: "${dto.query}"`, 'NlSearchService');

    const messages: ChatMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `NL_SEARCH: Parse this query: "${dto.query}"` },
    ];

    const response = await this.aiProvider.chat(messages, { temperature: 0.2 });

    try {
      const parsed = JSON.parse(response.content);
      return {
        ...parsed,
        originalQuery: dto.query,
      };
    } catch {
      this.logger.warn(`Failed to parse AI response as JSON: ${response.content}`, 'NlSearchService');
      return {
        keywords: [dto.query],
        geoRadius: 5,
        originalQuery: dto.query,
      };
    }
  }
}
