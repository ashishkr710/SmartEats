import { Test, type TestingModule } from '@nestjs/testing';
import { NlSearchService } from './nl-search.service';
import { AI_PROVIDER } from '../providers/ai-provider.interface';
import { Logger } from '../shared/logger/logger.service';

const mockAIProvider = {
  chat: jest.fn(),
  embed: jest.fn(),
};

const mockLogger = {
  log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn(),
};

describe('NlSearchService', () => {
  let service: NlSearchService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NlSearchService,
        { provide: AI_PROVIDER, useValue: mockAIProvider },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<NlSearchService>(NlSearchService);
    jest.clearAllMocks();
  });

  it('should parse a valid AI response into structured filters', async () => {
    const mockResult = { cuisine: 'italian', dietary: 'vegetarian', maxPrice: 400, keywords: ['pizza'], minRating: 4.0 };
    mockAIProvider.chat.mockResolvedValue({ content: JSON.stringify(mockResult) });

    const result = await service.parseQuery({ query: 'vegetarian pizza under 400 rupees' });

    expect(result.cuisine).toBe('italian');
    expect(result.dietary).toBe('vegetarian');
    expect(result.maxPrice).toBe(400);
    expect(result.originalQuery).toBe('vegetarian pizza under 400 rupees');
  });

  it('should return fallback result if AI returns invalid JSON', async () => {
    mockAIProvider.chat.mockResolvedValue({ content: 'Sorry, I cannot parse that' });

    const result = await service.parseQuery({ query: 'food near me' });

    expect(result.keywords).toEqual(['food near me']);
    expect(result.originalQuery).toBe('food near me');
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it('should pass temperature: 0.2 for deterministic parsing', async () => {
    mockAIProvider.chat.mockResolvedValue({ content: '{}' });

    await service.parseQuery({ query: 'biryani' });

    expect(mockAIProvider.chat).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ temperature: 0.2 }),
    );
  });
});
