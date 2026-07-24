import { registerAs } from '@nestjs/config';
export default registerAs('channels', () => ({
  sendgrid: {
    apiKey: process.env['SENDGRID_API_KEY'] ?? '',
    fromEmail: process.env['SENDGRID_FROM_EMAIL'] ?? 'noreply@smarteats.app',
  },
  twilio: {
    accountSid: process.env['TWILIO_ACCOUNT_SID'] ?? '',
    authToken: process.env['TWILIO_AUTH_TOKEN'] ?? '',
    fromNumber: process.env['TWILIO_FROM_NUMBER'] ?? '',
  },
  fcm: {
    serverKey: process.env['FCM_SERVER_KEY'] ?? '',
  },
}));
