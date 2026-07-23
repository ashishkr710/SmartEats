import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { Logger } from '../shared/logger/logger.service';

export interface CreatePaymentIntentParams {
  amount: number; // in smallest currency unit (paise)
  currency: string;
  customerId: string;
  orderId: string;
  idempotencyKey: string;
}

export interface PaymentIntentResult {
  paymentIntentId: string;
  clientSecret: string;
  status: string;
}

@Injectable()
export class PaymentService {
  private stripe: Stripe;
  private readonly webhookSecret: string;
  private readonly currency: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {
    const secretKey = configService.get<string>('stripe.secretKey') ?? '';
    this.webhookSecret = configService.get<string>('stripe.webhookSecret') ?? '';
    this.currency = configService.get<string>('stripe.currency') ?? 'inr';

    this.stripe = new Stripe(secretKey, { apiVersion: '2023-10-16' });
  }

  /**
   * Creates a Stripe PaymentIntent.
   * In dev environment with a test key starting with "sk_test_REPLACE",
   * we return a mock result so the service can run without a real Stripe account.
   */
  async createPaymentIntent(params: CreatePaymentIntentParams): Promise<PaymentIntentResult> {
    const secretKey = this.configService.get<string>('stripe.secretKey') ?? '';

    // Mock mode for development
    if (!secretKey || secretKey.startsWith('sk_test_REPLACE')) {
      this.logger.warn(
        'Stripe key not configured — returning mock payment intent',
        'PaymentService',
      );
      return {
        paymentIntentId: `pi_mock_${params.idempotencyKey}`,
        clientSecret: `pi_mock_${params.idempotencyKey}_secret_mock`,
        status: 'requires_payment_method',
      };
    }

    try {
      const intent = await this.stripe.paymentIntents.create(
        {
          amount: Math.round(params.amount * 100), // convert to paise
          currency: this.currency,
          metadata: {
            customerId: params.customerId,
            orderId: params.orderId,
          },
          automatic_payment_methods: { enabled: true },
        },
        { idempotencyKey: params.idempotencyKey },
      );

      return {
        paymentIntentId: intent.id,
        clientSecret: intent.client_secret ?? '',
        status: intent.status,
      };
    } catch (error) {
      this.logger.error(
        `Stripe PaymentIntent creation failed: ${(error as Error).message}`,
        (error as Error).stack,
        'PaymentService',
      );
      throw error;
    }
  }

  /**
   * Issues a full or partial refund.
   */
  async refund(paymentIntentId: string, amount?: number): Promise<void> {
    const secretKey = this.configService.get<string>('stripe.secretKey') ?? '';
    if (!secretKey || secretKey.startsWith('sk_test_REPLACE')) {
      this.logger.warn(`Mock refund issued for ${paymentIntentId}`, 'PaymentService');
      return;
    }

    try {
      await this.stripe.refunds.create({
        payment_intent: paymentIntentId,
        ...(amount ? { amount: Math.round(amount * 100) } : {}),
      });
    } catch (error) {
      this.logger.error(
        `Refund failed for ${paymentIntentId}: ${(error as Error).message}`,
        undefined,
        'PaymentService',
      );
      throw error;
    }
  }

  /**
   * Validates a Stripe webhook signature and returns the event.
   */
  constructWebhookEvent(payload: Buffer, signature: string): Stripe.Event {
    return this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
  }
}
