import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_PROVIDER, AIProvider, ChatMessage } from '../providers/ai-provider.interface';
import { FraudCheckDto, FraudCheckResult, FraudAction } from './dto/fraud.dto';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';

const SYSTEM_PROMPT = `You are a fraud detection AI for SmartEats, a food delivery app.
Analyze the order data and return a fraud score from 0.0 (no fraud) to 1.0 (definite fraud).

Consider these signals:
- Very high order amounts (> ₹5000) from new accounts are suspicious
- Multiple orders in a very short time from the same account
- Payment method type

ALWAYS respond with valid JSON only:
{
  "fraudScore": 0.0-1.0,
  "action": "ALLOW|REVIEW|BLOCK",
  "reasons": ["array", "of", "specific", "reasons"]
}`;

@Injectable()
export class FraudService implements OnModuleInit {
  private readonly scoreThreshold: number;

  constructor(
    @Inject(AI_PROVIDER) private readonly aiProvider: AIProvider,
    private readonly kafkaService: KafkaService,
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {
    this.scoreThreshold = this.configService.get<number>('openai.fraudScoreThreshold') ?? 0.7;
  }

  async onModuleInit() {
    // Subscribe to order.created events for real-time fraud checking
    await this.kafkaService.subscribe('order.created', async (payload) => {
      this.logger.log(`Fraud check triggered for order ${payload.orderId}`, 'FraudService');
      const dto: FraudCheckDto = {
        orderId: payload.orderId,
        customerId: payload.customerId,
        totalAmount: payload.totalAmount,
        paymentMethod: payload.paymentMethod,
        itemIds: payload.items?.map((i: any) => i.menuItemId),
      };
      const result = await this.checkFraud(dto);
      if (result.action === 'BLOCK' || result.action === 'REVIEW') {
        await this.kafkaService.publish('fraud.detected', result, payload.orderId);
        this.logger.warn(`Fraud alert for order ${payload.orderId}: score=${result.fraudScore}, action=${result.action}`, 'FraudService');
      }
    });
  }

  async checkFraud(dto: FraudCheckDto): Promise<FraudCheckResult> {
    const startTime = Date.now();

    // Rule-based pre-checks (fast path, no AI needed)
    const ruleReasons: string[] = [];
    let ruleScore = 0;

    if (dto.totalAmount > 5000) {
      ruleScore += 0.3;
      ruleReasons.push('Unusually large order amount');
    }

    if (dto.customerAge !== undefined && dto.customerAge < 1) {
      ruleScore += 0.4;
      ruleReasons.push('New account (less than 1 day old)');
    }

    if (ruleScore >= 0.7) {
      // Fast path — skip AI call if rules already flag it
      const action: FraudAction = ruleScore >= 0.7 ? 'BLOCK' : 'REVIEW';
      return {
        orderId: dto.orderId,
        fraudScore: Math.min(ruleScore, 1.0),
        action,
        reasons: ruleReasons,
        processingTimeMs: Date.now() - startTime,
      };
    }

    // AI-enhanced fraud check
    const messages: ChatMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `FRAUD_CHECK: Analyze this order:
Order ID: ${dto.orderId}
Customer ID: ${dto.customerId}
Total Amount: ₹${dto.totalAmount}
Payment Method: ${dto.paymentMethod ?? 'unknown'}
Account Age: ${dto.customerAge ?? 'unknown'} days
Total Past Orders: ${dto.totalPastOrders ?? 'unknown'}
Rule-based flags: ${ruleReasons.join(', ') || 'none'}`,
      },
    ];

    const response = await this.aiProvider.chat(messages, { temperature: 0.1 });

    try {
      const aiResult = JSON.parse(response.content);
      const combinedScore = Math.min((ruleScore + aiResult.fraudScore) / (ruleScore > 0 ? 1.5 : 1), 1.0);
      const action: FraudAction = combinedScore >= this.scoreThreshold ? 'BLOCK' : combinedScore >= 0.4 ? 'REVIEW' : 'ALLOW';

      return {
        orderId: dto.orderId,
        fraudScore: combinedScore,
        action,
        reasons: [...ruleReasons, ...(aiResult.reasons ?? [])],
        processingTimeMs: Date.now() - startTime,
      };
    } catch {
      this.logger.warn(`Failed to parse AI fraud response: ${response.content}`, 'FraudService');
      return {
        orderId: dto.orderId,
        fraudScore: ruleScore,
        action: ruleScore >= 0.7 ? 'BLOCK' : 'ALLOW',
        reasons: ruleReasons,
        processingTimeMs: Date.now() - startTime,
      };
    }
  }
}
