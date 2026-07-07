import { Channel, ConsumeMessage } from 'amqplib';
import { RabbitMQConnection, QUEUES } from '../RabbitMQConnection';
import { IWebhookRepository }    from '../../../domain/repositories/IWebhookRepository';
import { Logger }                from '../../../shared/utils/Logger';

export class WebhookConsumer {
  private channel?: Channel;
  private readonly logger = Logger.getInstance();

  constructor(private readonly webhookRepo: IWebhookRepository) {}

  async start(): Promise<void> {
    this.channel = await RabbitMQConnection.getChannel();

    await this.channel.consume(
      QUEUES.WEBHOOK_DELIVER,
      async (msg: ConsumeMessage | null) => {
        if (!msg) return;
        try {
          await this.deliver(msg);
          this.channel!.ack(msg);
        } catch (error) {
          this.logger.error('WebhookConsumer error', error as Error);
          this.channel!.nack(msg, false, false);
        }
      },
      { noAck: false },
    );

    this.logger.info('WebhookConsumer listening on', { queue: QUEUES.WEBHOOK_DELIVER });
  }

  private async deliver(msg: ConsumeMessage): Promise<void> {
    const data    = JSON.parse(msg.content.toString()) as { webhookId: string };
    const webhook = await this.webhookRepo.findById(data.webhookId);
    if (!webhook) return;

    try {
      const res = await fetch(webhook.endpoint, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(webhook.payload),
        signal:  AbortSignal.timeout(10_000), // 10s timeout
      });
      webhook.recordAttempt(res.ok);
      this.logger.info('Webhook delivered', { id: webhook.id, status: res.status });
    } catch (error) {
      webhook.recordAttempt(false);
      this.logger.warn('Webhook delivery failed', { id: webhook.id });
    }

    await this.webhookRepo.update(webhook);
  }
}
