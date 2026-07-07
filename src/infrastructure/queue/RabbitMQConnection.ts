/**
 * RabbitMQ Connection + Topology Setup
 *
 * ═══════════════════════════════════════════════════════════════
 *  RABBITMQ CONCEPTS
 * ═══════════════════════════════════════════════════════════════
 *
 * Exchange  — receives messages, routes them to queues
 * Queue     — stores messages until a consumer picks them up
 * Binding   — rule connecting an exchange to a queue (by routing key)
 *
 * Flow:
 *   Publisher → Exchange → (routing key) → Queue → Consumer
 *
 * DEAD LETTER EXCHANGE (DLX):
 *   If a consumer NACKs a message (processing failed),
 *   the message is forwarded to the DLX → DLQ (dead letter queue).
 *   From the DLQ you can inspect, replay, or alert on failed messages.
 *
 * DURABLE:
 *   Durable queues/exchanges survive a RabbitMQ broker restart.
 *   Persistent messages (delivery_mode=2) survive too.
 *   Without durable + persistent: messages are lost on restart.
 *
 * PREFETCH:
 *   channel.prefetch(1) = send at most 1 unacked message to a consumer.
 *   Without this, RabbitMQ floods the consumer with all queued messages.
 *   With it, each worker handles 1 message at a time → fair distribution.
 * ═══════════════════════════════════════════════════════════════
 */

import amqplib, { Connection, Channel } from 'amqplib';
import { Logger } from '../../shared/utils/Logger';

export const EXCHANGES = {
  PAYMENT:      'payment.exchange',
  WEBHOOK:      'webhook.exchange',
  DEAD_LETTER:  'dlx.exchange',
} as const;

export const QUEUES = {
  PAYMENT_PROCESS: 'payment.process',
  PAYMENT_DLQ:     'payment.process.dlq',
  WEBHOOK_DELIVER: 'webhook.deliver',
  WEBHOOK_DLQ:     'webhook.deliver.dlq',
} as const;

export const ROUTING_KEYS = {
  PAYMENT_PROCESS: 'payment.process',
  WEBHOOK_DELIVER: 'webhook.deliver',
} as const;

export class RabbitMQConnection {
  private static conn:    Connection;
  private static chan:    Channel;
  private static readonly logger = Logger.getInstance();

  static async getChannel(): Promise<Channel> {
    if (this.chan) return this.chan;

    this.conn = await amqplib.connect(
      process.env['RABBITMQ_URL'] ?? 'amqp://guest:guest@localhost:5672',
    );

    this.conn.on('error', (e: Error) => {
      this.logger.error('RabbitMQ connection error', e);
    });
    this.conn.on('close', () => {
      this.logger.warn('RabbitMQ closed — reconnecting in 5s');
      setTimeout(() => this.getChannel(), 5_000);
    });

    this.chan = await this.conn.createChannel();
    await this.chan.prefetch(1); // Fair dispatch: 1 message at a time per consumer

    await this.setupTopology(this.chan);
    this.logger.info('RabbitMQ connected, topology ready');
    return this.chan;
  }

  private static async setupTopology(ch: Channel): Promise<void> {
    // Dead letter exchange (receives failed/expired messages)
    await ch.assertExchange(EXCHANGES.DEAD_LETTER, 'direct', { durable: true });

    // Main exchanges
    await ch.assertExchange(EXCHANGES.PAYMENT, 'direct', { durable: true });
    await ch.assertExchange(EXCHANGES.WEBHOOK, 'direct', { durable: true });

    // Dead letter queues (for inspection & manual replay)
    await ch.assertQueue(QUEUES.PAYMENT_DLQ, { durable: true });
    await ch.assertQueue(QUEUES.WEBHOOK_DLQ, { durable: true });
    await ch.bindQueue(QUEUES.PAYMENT_DLQ, EXCHANGES.DEAD_LETTER, QUEUES.PAYMENT_PROCESS);
    await ch.bindQueue(QUEUES.WEBHOOK_DLQ, EXCHANGES.DEAD_LETTER, QUEUES.WEBHOOK_DELIVER);

    // Main queues — point failed messages at DLX
    await ch.assertQueue(QUEUES.PAYMENT_PROCESS, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange':    EXCHANGES.DEAD_LETTER,
        'x-dead-letter-routing-key': QUEUES.PAYMENT_PROCESS,
        'x-message-ttl':             86_400_000, // 24h
      },
    });
    await ch.assertQueue(QUEUES.WEBHOOK_DELIVER, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange':    EXCHANGES.DEAD_LETTER,
        'x-dead-letter-routing-key': QUEUES.WEBHOOK_DELIVER,
      },
    });

    // Bindings
    await ch.bindQueue(QUEUES.PAYMENT_PROCESS, EXCHANGES.PAYMENT, ROUTING_KEYS.PAYMENT_PROCESS);
    await ch.bindQueue(QUEUES.WEBHOOK_DELIVER, EXCHANGES.WEBHOOK, ROUTING_KEYS.WEBHOOK_DELIVER);
  }

  static async close(): Promise<void> {
    try {
      await this.chan?.close();
      await this.conn?.close();
    } catch { /* ignore on shutdown */ }
  }
}
