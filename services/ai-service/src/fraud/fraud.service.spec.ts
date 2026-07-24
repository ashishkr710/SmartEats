import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { FraudService } from './fraud.service';
import { AI_PROVIDER } from '../providers/ai-provider.interface';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';
import { FraudCheckDto } from './dto/fraud.dto';

const mockAIProvider = { chat: jest.fn() };
const mockKafkaService = { subscribe: jest.fn(), publish: jest.fn() };
const mockConfigService = {
  get: jest.fn().mockImplementation((key: string) => {
    if (key === 'openai.fraudScoreThreshold') return 0.7;
    return undefined;
  }),
};
const mockLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

const BASE_DTO: FraudCheckDto = {
  orderId: 'order-uuid-1',
  customerId: 'cust-uuid-1',
  totalAmount: 500,
  paymentMethod: 'card',
  totalPastOrders: 10,
};

describe('FraudService', () => {
  let service: FraudService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FraudService,
        { provide: AI_PROVIDER, useValue: mockAIProvider },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<FraudService>(FraudService);
    jest.clearAllMocks();
  });

  describe('checkFraud', () => {
    it('should return ALLOW for a normal order with low AI score', async () => {
      mockAIProvider.chat.mockResolvedValue({
        content: JSON.stringify({ fraudScore: 0.05, action: 'ALLOW', reasons: [] }),
      });

      const result = await service.checkFraud(BASE_DTO);

      expect(result.action).toBe('ALLOW');
      expect(result.fraudScore).toBeLessThan(0.7);
      expect(result.orderId).toBe('order-uuid-1');
    });

    it('should return BLOCK for a very high amount + new account without calling AI', async () => {
      const dto = { ...BASE_DTO, totalAmount: 15000, customerAge: 0 };

      const result = await service.checkFraud(dto);

      expect(result.action).toBe('BLOCK');
      expect(result.fraudScore).toBeGreaterThanOrEqual(0.7);
      expect(result.reasons).toContain('Unusually large order amount');
      expect(result.reasons).toContain('New account (less than 1 day old)');
      expect(mockAIProvider.chat).not.toHaveBeenCalled(); // fast-path skips AI
    });

    it('should return REVIEW for borderline cases', async () => {
      mockAIProvider.chat.mockResolvedValue({
        content: JSON.stringify({ fraudScore: 0.45, action: 'REVIEW', reasons: ['Unusual location'] }),
      });

      const dto = { ...BASE_DTO, totalAmount: 5500 };
      const result = await service.checkFraud(dto);

      expect(result.action).toBe('REVIEW');
      expect(result.reasons).toContain('Unusually large order amount');
    });

    it('should handle invalid AI response gracefully', async () => {
      mockAIProvider.chat.mockResolvedValue({ content: 'network error occurred' });

      const result = await service.checkFraud(BASE_DTO);

      expect(result.action).toBe('ALLOW');
      expect(mockLogger.warn).toHaveBeenCalled();
    });

    it('should return processingTimeMs in results', async () => {
      mockAIProvider.chat.mockResolvedValue({
        content: JSON.stringify({ fraudScore: 0.1, action: 'ALLOW', reasons: [] }),
      });

      const result = await service.checkFraud(BASE_DTO);

      expect(result.processingTimeMs).toBeGreaterThanOrEqual(0);
    });
  });
});
