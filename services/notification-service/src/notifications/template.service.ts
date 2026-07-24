import { Injectable } from '@nestjs/common';
import * as Handlebars from 'handlebars';
import { RenderedNotification } from './dto/notification.dto';
import { Logger } from '../shared/logger/logger.service';

const TEMPLATES: Record<string, { subject?: string; body: string }> = {
  'welcome': {
    subject: 'Welcome to SmartEats, {{name}}! 🍔',
    body: 'Hi {{name}}, welcome to SmartEats! Start exploring restaurants near you.',
  },
  'email-verification': {
    subject: 'Verify your SmartEats account',
    body: 'Hi {{name}}, please verify your email by clicking: {{verificationUrl}}',
  },
  'order-confirmed': {
    subject: 'Order Confirmed — #{{orderId}} 🎉',
    body: 'Hi {{name}}, your order #{{orderId}} from {{restaurantName}} has been confirmed! Estimated delivery: {{eta}} mins.',
  },
  'driver-assigned': {
    subject: 'Driver is on the way! 🏍️',
    body: 'Your driver {{driverName}} has been assigned to your order #{{orderId}} and is heading to the restaurant.',
  },
  'order-picked-up': {
    subject: 'Order picked up 🛵',
    body: 'Your order #{{orderId}} has been picked up by {{driverName}} and is on the way to you!',
  },
  'order-delivered': {
    subject: 'Order Delivered — Enjoy your meal! 😋',
    body: 'Hi {{name}}, your order #{{orderId}} has been delivered. Enjoy your meal! Rate your experience.',
  },
  'fraud-alert': {
    subject: '⚠️ Fraud Alert — Order #{{orderId}}',
    body: 'ALERT: Order #{{orderId}} (Customer: {{customerId}}) has a fraud score of {{fraudScore}}. Action: {{action}}.',
  },
  'order-cancelled': {
    subject: 'Order Cancelled — #{{orderId}}',
    body: 'Hi {{name}}, your order #{{orderId}} has been cancelled. Refund will be processed in 24-48 hours.',
  },
};

@Injectable()
export class TemplateService {
  private compiledCache: Map<string, Handlebars.TemplateDelegate> = new Map();

  constructor(private readonly logger: Logger) {}

  render(templateName: string, data: Record<string, any>): RenderedNotification {
    const template = TEMPLATES[templateName];
    if (!template) {
      this.logger.warn(`Template not found: ${templateName}`, 'TemplateService');
      return { body: `Notification: ${templateName}` };
    }

    if (!this.compiledCache.has(templateName + '_body')) {
      this.compiledCache.set(templateName + '_body', Handlebars.compile(template.body));
      if (template.subject) {
        this.compiledCache.set(templateName + '_subject', Handlebars.compile(template.subject));
      }
    }

    const bodyFn = this.compiledCache.get(templateName + '_body')!;
    const subjectFn = this.compiledCache.get(templateName + '_subject');

    return {
      body: bodyFn(data),
      subject: subjectFn ? subjectFn(data) : undefined,
    };
  }
}
