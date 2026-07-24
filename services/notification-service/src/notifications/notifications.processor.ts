import { OnQueueFailed, Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { NotificationJob } from './dto/notification.dto';
import { NotificationLog, NotificationLogDocument } from './entities/notification-log.schema';
import { TemplateService } from './template.service';
import { EmailChannel, PushChannel, SmsChannel } from './channels/channels.service';
import { Logger } from '../shared/logger/logger.service';
import { NOTIFICATION_QUEUE } from './notifications.service';

@Processor(NOTIFICATION_QUEUE)
export class NotificationsProcessor {
  constructor(
    @InjectModel(NotificationLog.name) private readonly logModel: Model<NotificationLogDocument>,
    private readonly templateService: TemplateService,
    private readonly emailChannel: EmailChannel,
    private readonly smsChannel: SmsChannel,
    private readonly pushChannel: PushChannel,
    private readonly logger: Logger,
  ) {}

  @Process()
  async handleNotification(job: Job<NotificationJob>): Promise<void> {
    const { userId, channel, templateName, to, payload } = job.data;
    this.logger.debug(`Processing ${channel} notification: ${templateName} for user ${userId}`, 'NotificationsProcessor');

    const logEntry = await this.logModel.create({
      userId,
      channel,
      templateName,
      status: 'pending',
      payload,
      attempts: job.attemptsMade + 1,
    });

    try {
      const rendered = this.templateService.render(templateName, payload);

      if (channel === 'email') {
        await this.emailChannel.send(to, rendered);
      } else if (channel === 'sms') {
        await this.smsChannel.send(to, rendered);
      } else if (channel === 'push') {
        await this.pushChannel.send(to, rendered);
      }

      await this.logModel.updateOne({ _id: logEntry._id }, { status: 'sent', sentAt: new Date(), attempts: job.attemptsMade + 1 });
      this.logger.log(`${channel} notification sent: ${templateName} → ${to}`, 'NotificationsProcessor');
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      await this.logModel.updateOne({ _id: logEntry._id }, { status: 'failed', error: errorMsg, attempts: job.attemptsMade + 1 });
      throw err; // rethrow for BullMQ retry
    }
  }

  @OnQueueFailed()
  async onFailed(job: Job<NotificationJob>, err: Error): Promise<void> {
    if (job.attemptsMade >= 3) {
      // Move to DLQ — update all failed logs for this job to 'dlq'
      await this.logModel.updateMany(
        { userId: job.data.userId, templateName: job.data.templateName, status: 'failed' },
        { status: 'dlq' },
      );
      this.logger.error(`DLQ: ${job.data.channel}/${job.data.templateName} for user ${job.data.userId} after ${job.attemptsMade} attempts`, err.stack, 'NotificationsProcessor');
    }
  }
}
