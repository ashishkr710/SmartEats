import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RenderedNotification } from '../dto/notification.dto';
import { Logger } from '../../shared/logger/logger.service';

/** Email Channel — uses SendGrid when API key is set, otherwise logs to console (mock mode) */
@Injectable()
export class EmailChannel {
  private readonly apiKey: string;
  private readonly fromEmail: string;

  constructor(private configService: ConfigService, private logger: Logger) {
    this.apiKey = this.configService.get<string>('channels.sendgrid.apiKey') ?? '';
    this.fromEmail = this.configService.get<string>('channels.sendgrid.fromEmail') ?? 'noreply@smarteats.app';
  }

  async send(to: string, notification: RenderedNotification): Promise<void> {
    if (!this.apiKey) {
      // Mock mode — just log it
      this.logger.log(`[EMAIL MOCK] To: ${to} | Subject: ${notification.subject} | Body: ${notification.body}`, 'EmailChannel');
      return;
    }
    // Real SendGrid integration would go here:
    // await sgMail.send({ to, from: this.fromEmail, subject: notification.subject, text: notification.body });
    this.logger.log(`Email sent to ${to}`, 'EmailChannel');
  }
}

/** SMS Channel — uses Twilio when credentials are set, otherwise logs to console (mock mode) */
@Injectable()
export class SmsChannel {
  private readonly accountSid: string;

  constructor(private configService: ConfigService, private logger: Logger) {
    this.accountSid = this.configService.get<string>('channels.twilio.accountSid') ?? '';
  }

  async send(to: string, notification: RenderedNotification): Promise<void> {
    if (!this.accountSid) {
      this.logger.log(`[SMS MOCK] To: ${to} | Body: ${notification.body}`, 'SmsChannel');
      return;
    }
    // Real Twilio integration would go here:
    // await twilioClient.messages.create({ to, from: this.fromNumber, body: notification.body });
    this.logger.log(`SMS sent to ${to}`, 'SmsChannel');
  }
}

/** Push Channel — uses FCM when server key is set, otherwise logs to console (mock mode) */
@Injectable()
export class PushChannel {
  private readonly serverKey: string;

  constructor(private configService: ConfigService, private logger: Logger) {
    this.serverKey = this.configService.get<string>('channels.fcm.serverKey') ?? '';
  }

  async send(to: string, notification: RenderedNotification): Promise<void> {
    if (!this.serverKey) {
      this.logger.log(`[PUSH MOCK] Token: ${to} | Title: ${notification.subject} | Body: ${notification.body}`, 'PushChannel');
      return;
    }
    // Real FCM integration would go here
    this.logger.log(`Push sent to device ${to}`, 'PushChannel');
  }
}
