export interface NotificationJob {
  userId: string;
  channel: 'email' | 'sms' | 'push';
  templateName: string;
  to: string; // email address, phone number, or device token
  payload: Record<string, any>;
}

export interface RenderedNotification {
  subject?: string;
  body: string;
  html?: string;
}
