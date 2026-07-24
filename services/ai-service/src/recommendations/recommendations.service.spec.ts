import { Test, type TestingModule } from '@nestjs/testing';
import { RecommendationsService } from './recommendations.service';
import { AI_PROVIDER } from '../providers/ai-provider.interface';
import { Logger } from '../shared/logger/logger.service';

const mockAIProvider = { chat: jest.fn() };
const mockLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

describe('RecommendationsService', () => {
  let service: RecommendationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecommendationsService,
        { provide: AI_PROVIDER, useValue: mockAIProvider },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();
    service = module.get<RecommendationsService>(RecommendationsService);
    jest.clearAllMocks();
  });

  it('should return recommendations parsed from AI response', async () => {
    const mockRecs = [
      { menuItemId: 'item-001', name: 'Paneer Tikka', reason: 'Matches your taste', score: 0.9 },
      { menuItemId: 'item-002', name: 'Dal Makhani', reason: 'Popular in your area', score: 0.8 },
      { menuItemId: 'item-003', name: 'Garlic Naan', reason: 'Great companion', score: 0.7 },
    ];
    mockAIProvider.chat.mockResolvedValue({ content: JSON.stringify(mockRecs) });

    const result = await service.getRecommendations({
      orderHistory: [{ menuItemId: 'x', name: 'Palak Paneer', cuisine: 'north-indian', price: 350 }],
      city: 'bengaluru',
    });

    expect(result).toHaveLength(3);
    expect(result[0].menuItemId).toBe('item-001');
    expect(result[0].score).toBe(0.9);
  });

  it('should return empty array if AI returns invalid JSON', async () => {
    mockAIProvider.chat.mockResolvedValue({ content: 'I cannot provide recommendations right now.' });

    const result = await service.getRecommendations({
      orderHistory: [],
    });

    expect(result).toEqual([]);
    expect(mockLogger.warn).toHaveBeenCalled();
  });
});
