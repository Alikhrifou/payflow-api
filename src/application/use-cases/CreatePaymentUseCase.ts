/**
 * CreatePaymentUseCase
 *
 * APPLICATION LAYER orchestrates:
 *   1. Idempotency check (Redis) — prevents duplicate charges on retry
 *   2. Create domain entity
 *   3. Persist to DB
 *   4. Publish domain events
 *   5. Cache result for idempotency
 *
 * SOLID principles:
 *   S — Single Responsibility: only handles payment creation
 *   O — Open for extension: add steps without changing this class
 *   D — Depends on abstractions (IPaymentRepository), not concretions
 *
 * TYPESCRIPT CONCEPTS:
 *   - @injectable + @inject decorators (tsyringe DI)
 *   - Constructor injection
 *   - Implements generic IUseCase<In, Out>
 */

import { injectable, inject } from 'tsyringe';
import { IUseCase }              from '../interfaces/IUseCase';
import { CreatePaymentDto }      from '../dtos/CreatePaymentDto';
import { Money }                 from '../../domain/value-objects/Money';
import { Payment }               from '../../domain/entities/Payment';
import { IPaymentRepository }    from '../../domain/repositories/IPaymentRepository';
import { HttpError }             from '../../shared/errors/HttpError';
import { Logger }                from '../../shared/utils/Logger';
import { TOKENS }                from '../../container/tokens';
import type { ICacheService }    from '../../infrastructure/cache/CacheService';
import type { IDomainEventEmitter } from '../../infrastructure/events/DomainEventEmitter';

export interface CreatePaymentResult {
  paymentId:      string;
  status:         string;
  amount:         number;
  currency:       string;
  idempotencyKey: string;
  createdAt:      Date;
}

@injectable()
export class CreatePaymentUseCase implements IUseCase<CreatePaymentDto, CreatePaymentResult> {
  private readonly logger = Logger.getInstance();

  constructor(
    @inject(TOKENS.PaymentRepository) private readonly paymentRepo: IPaymentRepository,
    @inject(TOKENS.CacheService)      private readonly cache: ICacheService,
    @inject(TOKENS.EventEmitter)      private readonly eventEmitter: IDomainEventEmitter,
  ) {}

  async execute(dto: CreatePaymentDto): Promise<CreatePaymentResult> {
    this.logger.info('CreatePaymentUseCase.execute', { key: dto.idempotencyKey });

    // ── 1. Redis idempotency check ───────────────────────────────
    // If the client retried the SAME request (same UUID), return the
    // cached response — do NOT charge them again.
    const cacheKey  = `idempotency:${dto.idempotencyKey}`;
    const cached    = await this.cache.get(cacheKey);
    if (cached) {
      this.logger.info('Idempotency cache hit', { key: dto.idempotencyKey });
      return JSON.parse(cached) as CreatePaymentResult;
    }

    // ── 2. DB-level duplicate check ──────────────────────────────
    const existing = await this.paymentRepo.findByIdempotencyKey(dto.idempotencyKey);
    if (existing) throw HttpError.idempotencyConflict(dto.idempotencyKey);

    // ── 3. Domain entity creation ────────────────────────────────
    const money   = Money.fromDecimal(dto.amount, dto.currency);
    const payment = Payment.create(money, dto.idempotencyKey, dto.metadata);

    // ── 4. Persist ───────────────────────────────────────────────
    await this.paymentRepo.save(payment);

    // ── 5. Dispatch domain events ────────────────────────────────
    // Pull clears the internal event list
    for (const event of payment.pullDomainEvents()) {
      this.eventEmitter.emit(event.eventType, event);
    }

    const result: CreatePaymentResult = {
      paymentId:      payment.id,
      status:         payment.status,
      amount:         payment.amount.toDecimal(),
      currency:       payment.currency,
      idempotencyKey: payment.idempotencyKey,
      createdAt:      payment.createdAt,
    };

    // ── 6. Cache for 24h ─────────────────────────────────────────
    await this.cache.set(cacheKey, JSON.stringify(result), 86_400);

    return result;
  }
}
