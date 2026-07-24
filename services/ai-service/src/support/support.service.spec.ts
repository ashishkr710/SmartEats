import { Test, type TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { SupportService } from './support.service';
import { AI_PROVIDER } from '../providers/ai-provider.interface';
import { Logger } from '../shared/logger/logger.service';

const CONVERSATION_MODEL_TOKEN = 'Conversation';

const mockAIProvider = { chat: jest.fn() };
const mockLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

const mockSavedDoc = {
  _id: { toString: () => 'conv-123' },
  userId: 'user-1',
  type: 'support',
  messages: [] as any[],
  ttl: new Date(),
  save: jest.fn().mockResolvedValue(undefined),
};

const mockConversationModel = {
  findOne: jest.fn(),
  create: jest.fn(),
};

describe('SupportService', () => {
  let service: SupportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupportService,
        { provide: AI_PROVIDER, useValue: mockAIProvider },
        { provide: getModelToken(CONVERSATION_MODEL_TOKEN), useValue: mockConversationModel },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<SupportService>(SupportService);
    jest.clearAllMocks();
  });

  describe('chat', () => {
    it('should create a new conversation if none exists and return AI reply', async () => {
      mockConversationModel.findOne.mockReturnValue({
        sort: jest.fn().mockResolvedValue(null),
      });
      const savedDoc = { ...mockSavedDoc, messages: [], save: jest.fn().mockResolvedValue(undefined) };
      mockConversationModel.create.mockResolvedValue(savedDoc);

      mockAIProvider.chat.mockResolvedValue({ content: 'Your order is on its way!' });

      const result = await service.chat('user-1', { message: 'Where is my order?' });

      expect(result.reply).toBe('Your order is on its way!');
      expect(result.conversationId).toBe('conv-123');
    });

    it('should include orderId in system prompt when provided', async () => {
      mockConversationModel.findOne.mockReturnValue({
        sort: jest.fn().mockResolvedValue(null),
      });
      const savedDoc = { ...mockSavedDoc, messages: [], save: jest.fn().mockResolvedValue(undefined) };
      mockConversationModel.create.mockResolvedValue(savedDoc);

      mockAIProvider.chat.mockResolvedValue({ content: 'Checking your order now...' });

      await service.chat('user-1', { message: 'Check my order', orderId: 'order-abc' });

      expect(mockAIProvider.chat).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ role: 'system', content: expect.stringContaining('order-abc') }),
        ]),
        expect.any(Object),
      );
    });
  });
});
