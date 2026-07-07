/**
 * ProcessPaymentUseCase
 *
 * WHY ASYNC via QUEUE?
 *   Payment processing involves:
 *     - Fraud detection (CPU-intensive → Worker Thread)
 *     - External gateway call (slow, can timeout/fail)
 *     - Retry logic with backoff
 *
 *   Doing all this synchronously in an HTTP request would:
 *     - Hold the HTTP connection open for 2–5 seconds
 *     - Cause timeouts if the gateway is slow
 *     - Have no retry capability if the process crashes mid-flight
 *
 *   SOLUTION: This use case changes status to PROCESSING and publishes
 *   a message to RabbitMQ. The PaymentConsumer picks it up asynchronously.
 *   HTTP returns immediately with 200 + "processing".
 */

import { injectable, inject } from 'tsyringe';
import { IUseCase }             from '../interfaces/IUseCase';
import { ProcessPaymentDto }    from '../dtos/ProcessPaymentDto';
import { IPaymentRepository }   from '../../domain/repositories/IPaymentRepository';
import { PaymentStatus }        from '../../domain/value-objects/PaymentStatus';
import { DomainError }          from '../../shared/errors/DomainError';
import { Logger }               from '../../shared/utils/Logger';
import { TOKENS }               from '../../container/tokens';
import type { IPaymentPublisher } from '../../infrastructure/queue/publishers/PaymentPublisher';

export interface ProcessPaymentResult {
  paymentId: string;
  status:    string;
  message:   string;
}

@injectable()
export class ProcessPaymentUseCase implements IUseCase<ProcessPaymentDto, ProcessPaymentResult> {
  private readonly logger = Logger.getInstance();

  constructor(
    @inject(TOKENS.PaymentRepository) private readonly paymentRepo: IPaymentRepository,
    @inject(TOKENS.PaymentPublisher)  private readonly publisher: IPaymentPublisher,
  ) {}

  async execute(dto: ProcessPaymentDto): Promise<ProcessPaymentResult> {
    const payment = await this.paymentRepo.findById(dto.paymentId);
    if (!payment) throw DomainError.paymentNotFound(dto.paymentId);

    if (payment.status !== PaymentStatus.PENDING) {
      throw DomainError.paymentAlreadyProcessed(dto.paymentId);
    }

    // State transition: PENDING → PROCESSING
    payment.startProcessing();
    await this.paymentRepo.update(payment);

    // Publish to RabbitMQ queue → PaymentConsumer will do the actual work
    await this.publisher.publishPaymentProcess({
      paymentId: payment.id,
      amount:    payment.amount.amount,
      currency:  payment.currency,
    });

    this.logger.info('Payment queued for processing', { paymentId: payment.id });

    return {
      paymentId: payment.id,
      status:    payment.status,
      message:   'Payment is being processed asynchronously',
    };
  }
}
