import {
  Controller,
  Post,
  Req,
  Res,
  Headers,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { type Request, type Response } from 'express';
import { PaymentService } from './payment.service';
import { OrdersService } from '../orders/orders.service';
import { OrderStatus, PaymentStatus } from '../orders/entities/order.entity';
import { Logger } from '../shared/logger/logger.service';
import Stripe from 'stripe';

@ApiTags('webhooks')
@Controller({ path: 'webhooks', version: '1' })
export class StripeWebhookController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly ordersService: OrdersService,
    private readonly logger: Logger,
  ) {}

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stripe webhook receiver' })
  async handleStripeWebhook(
    @Req() req: Request,
    @Res() res: Response,
    @Headers('stripe-signature') signature: string,
  ): Promise<void> {
    const rawBody = req.body as Buffer;

    let event: Stripe.Event;
    try {
      event = this.paymentService.constructWebhookEvent(rawBody, signature);
    } catch (error) {
      this.logger.error(
        `Stripe webhook signature verification failed: ${(error as Error).message}`,
        undefined,
        'StripeWebhookController',
      );
      res.status(400).json({ error: 'Invalid signature' });
      return;
    }

    try {
      switch (event.type) {
        case 'payment_intent.succeeded': {
          const intent = event.data.object as Stripe.PaymentIntent;
          const orderId = intent.metadata['orderId'];
          if (orderId) {
            await this.ordersService.handlePaymentSuccess(orderId, intent.id);
          }
          break;
        }

        case 'payment_intent.payment_failed': {
          const intent = event.data.object as Stripe.PaymentIntent;
          const orderId = intent.metadata['orderId'];
          if (orderId) {
            await this.ordersService.handlePaymentFailure(orderId);
          }
          break;
        }

        default:
          this.logger.debug(`Unhandled Stripe event: ${event.type}`, 'StripeWebhookController');
      }

      res.status(200).json({ received: true });
    } catch (error) {
      this.logger.error(
        `Webhook processing error: ${(error as Error).message}`,
        (error as Error).stack,
        'StripeWebhookController',
      );
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
}
