import { injectable, inject } from 'tsyringe';
import { IUseCase }                from '../interfaces/IUseCase';
import { RefundPaymentDto }        from '../dtos/RefundPaymentDto';
import { IPaymentRepository }      from '../../domain/repositories/IPaymentRepository';
import { IRefundRepository }       from '../../domain/repositories/IRefundRepository';
import { ITransactionRepository }  from '../../domain/repositories/ITransactionRepository';
import { PaymentStatus }           from '../../domain/value-objects/PaymentStatus';
import { Money }                   from '../../domain/value-objects/Money';
import { Refund }                  from '../../domain/entities/Refund';
import { Transaction }             from '../../domain/entities/Transaction';
import { RefundInitiatedEvent }    from '../../domain/events/RefundInitiatedEvent';
import { DomainError }             from '../../shared/errors/DomainError';
import { Logger }                  from '../../shared/utils/Logger';
import { TOKENS }                  from '../../container/tokens';
import type { IDomainEventEmitter } from '../../infrastructure/events/DomainEventEmitter';

export interface RefundResult {
  refundId:  string;
  paymentId: string;
  amount:    number;
  currency:  string;
  status:    string;
}

@injectable()
export class RefundPaymentUseCase implements IUseCase<RefundPaymentDto, RefundResult> {
  private readonly logger = Logger.getInstance();

  constructor(
    @inject(TOKENS.PaymentRepository)     private readonly paymentRepo:     IPaymentRepository,
    @inject(TOKENS.RefundRepository)      private readonly refundRepo:      IRefundRepository,
    @inject(TOKENS.TransactionRepository) private readonly transactionRepo: ITransactionRepository,
    @inject(TOKENS.EventEmitter)          private readonly eventEmitter:    IDomainEventEmitter,
  ) {}

  async execute(dto: RefundPaymentDto): Promise<RefundResult> {
    const payment = await this.paymentRepo.findById(dto.paymentId);
    if (!payment) throw DomainError.paymentNotFound(dto.paymentId);

    if (
      payment.status !== PaymentStatus.COMPLETED &&
      payment.status !== PaymentStatus.PARTIALLY_REFUNDED
    ) {
      throw DomainError.paymentAlreadyProcessed(dto.paymentId);
    }

    const refundMoney = Money.fromDecimal(dto.amount, payment.currency);
    if (refundMoney.isGreaterThan(payment.amount)) {
      throw DomainError.refundExceedsAmount(dto.amount, payment.amount.toDecimal());
    }

    // Check existing completed refunds — prevent over-refunding
    const existingRefunds  = await this.refundRepo.findByPaymentId(dto.paymentId);
    const totalRefunded    = existingRefunds
      .filter((r) => r.status === 'COMPLETED')
      .reduce((sum, r) => sum.add(r.amount), Money.fromCents(0, payment.currency));

    const remaining = payment.amount.subtract(totalRefunded);
    if (refundMoney.isGreaterThan(remaining)) {
      throw DomainError.refundExceedsAmount(dto.amount, remaining.toDecimal());
    }

    // Create refund + audit transaction
    const refund      = Refund.create(payment.id, refundMoney, dto.reason);
    const transaction = Transaction.create(payment.id, 'REFUND', refundMoney);

    // Update payment status
    const isFullRefund = refundMoney.equals(remaining);
    isFullRefund ? payment.markRefunded() : payment.markPartiallyRefunded();

    // Persist everything concurrently (Promise.all = parallel I/O)
    await Promise.all([
      this.refundRepo.save(refund),
      this.transactionRepo.save(transaction),
      this.paymentRepo.update(payment),
    ]);

    this.eventEmitter.emit(
      'refund.initiated',
      new RefundInitiatedEvent(refund.id, payment.id, refundMoney),
    );

    this.logger.info('Refund created', { refundId: refund.id, paymentId: payment.id });

    return {
      refundId:  refund.id,
      paymentId: payment.id,
      amount:    refundMoney.toDecimal(),
      currency:  payment.currency,
      status:    refund.status,
    };
  }
}
