/**
 * PaymentConsumer — processes payments from RabbitMQ
 *
 * ═══════════════════════════════════════════════════════════════
 *  QUEUE PATTERN: Producer / Consumer
 * ═══════════════════════════════════════════════════════════════
 *
 * MANUAL ACK (noAck: false):
 *   Message is removed from the queue ONLY after:
 *     channel.ack(msg)   → success
 *     channel.nack(msg)  → failure (→ DLQ)
 *
 *   WHY: If the process crashes mid-flight, the message stays in the
 *   queue and is delivered to another consumer → guaranteed processing.
 *
 *   With noAck: true → message is removed immediately on delivery.
 *   If the process crashes → message is lost forever.
 *
 * WORKER THREAD:
 *   Fraud detection is CPU-intensive.
 *   Running it on the main thread would block ALL other work.
 *   We offload to a worker thread (separate CPU core).
 * ═══════════════════════════════════════════════════════════════
 */

import { Channel, ConsumeMessage } from 'amqplib';
import { RabbitMQConnection, QUEUES } from '../RabbitMQConnection';
import { WorkerPool }            from '../../workers/WorkerPool';
import { IPaymentRepository }    from '../../../domain/repositories/IPaymentRepository';
import { ITransactionRepository }from '../../../domain/repositories/ITransactionRepository';
import { IDomainEventEmitter }   from '../../events/DomainEventEmitter';
import { Transaction }           from '../../../domain/entities/Transaction';
import { Money }                 from '../../../domain/value-objects/Money';
import { Logger }                from '../../../shared/utils/Logger';

export class PaymentConsumer {
  private channel?: Channel;
  private readonly logger = Logger.getInstance();

  constructor(
    private readonly paymentRepo:     IPaymentRepository,
    private readonly transactionRepo: ITransactionRepository,
    private readonly eventEmitter:    IDomainEventEmitter,
    private readonly workerPool:      WorkerPool,
  ) {}

  async start(): Promise<void> {
    this.channel = await RabbitMQConnection.getChannel();

    await this.channel.consume(
      QUEUES.PAYMENT_PROCESS,
      async (msg: ConsumeMessage | null) => {
        if (!msg) return;
        try {
          await this.processMessage(msg);
          this.channel!.ack(msg);                // Remove from queue on success
        } catch (error) {
          this.logger.error('PaymentConsumer error', error as Error);
          this.channel!.nack(msg, false, false); // Send to DLQ on failure
        }
      },
      { noAck: false }, // Manual acknowledgment
    );

    this.logger.info('PaymentConsumer listening on', { queue: QUEUES.PAYMENT_PROCESS });
  }

  private async processMessage(msg: ConsumeMessage): Promise<void> {
    // BUFFER: msg.content is raw bytes — .toString() converts to JSON string
    const data = JSON.parse(msg.content.toString()) as {
      paymentId: string;
      amount:    number;
      currency:  string;
    };

    const payment = await this.paymentRepo.findById(data.paymentId);
    if (!payment) {
      this.logger.warn('Consumer: payment not found', { paymentId: data.paymentId });
      return;
    }

    // ── WORKER THREAD: Fraud detection (CPU-intensive) ────────────
    // Runs in a separate thread — main event loop stays responsive
    const fraud = await this.workerPool.runFraudCheck({
      paymentId: payment.id,
      amount:    payment.amount.amount,
      currency:  payment.currency,
    });

    if (fraud.isSuspicious) {
      this.logger.warn('Suspicious payment', { paymentId: payment.id, score: fraud.riskScore });
      payment.fail(`Fraud check failed: ${fraud.reason ?? 'high risk score'}`);
      await this.paymentRepo.update(payment);
      return;
    }

    // Simulate payment gateway call (async I/O — doesn't block)
    await this.callGateway();

    // Record transaction
    const money       = Money.fromCents(data.amount, data.currency);
    const transaction = Transaction.create(payment.id, 'CHARGE', money, `gw-${Date.now()}`);
    await this.transactionRepo.save(transaction);

    // Complete payment → records domain event
    payment.complete();
    await this.paymentRepo.update(payment);

    // Dispatch domain events (triggers webhook scheduling, etc.)
    for (const event of payment.pullDomainEvents()) {
      this.eventEmitter.emit(event.eventType, event);
    }

    this.logger.info('Payment completed', { paymentId: payment.id });
  }

  // Simulated external gateway call
  private callGateway(): Promise<void> {
    return new Promise<void>((resolve) => setTimeout(resolve, 50 + Math.random() * 150));
  }
}
