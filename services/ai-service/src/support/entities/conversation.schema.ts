import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ConversationDocument = Conversation & Document;

export class ConversationMessage {
  @Prop({ required: true, enum: ['user', 'assistant', 'system'] })
  role: 'user' | 'assistant' | 'system';

  @Prop({ required: true })
  content: string;

  @Prop({ default: () => new Date() })
  timestamp: Date;
}

@Schema({ timestamps: true, collection: 'conversations' })
export class Conversation {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, default: 'support' })
  type: 'support' | 'analytics';

  @Prop({ type: [{ role: String, content: String, timestamp: Date }], default: [] })
  messages: ConversationMessage[];

  @Prop()
  createdAt: Date;

  @Prop({ expires: '7d' }) // TTL index — auto-delete after 7 days
  ttl: Date;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);
