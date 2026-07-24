import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type NotificationLogDocument = NotificationLog & Document;

export type NotificationChannel = 'email' | 'sms' | 'push';
export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'dlq';

@Schema({ timestamps: true, collection: 'notification_logs' })
export class NotificationLog {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  channel: NotificationChannel;

  @Prop({ required: true })
  templateName: string;

  @Prop({ required: true, enum: ['pending', 'sent', 'failed', 'dlq'], default: 'pending' })
  status: NotificationStatus;

  @Prop({ type: Object })
  payload: Record<string, any>;

  @Prop({ default: 0 })
  attempts: number;

  @Prop()
  error?: string;

  @Prop()
  sentAt?: Date;

  @Prop()
  createdAt: Date;
}

export const NotificationLogSchema = SchemaFactory.createForClass(NotificationLog);
