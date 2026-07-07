/**
 * PaymentRepository — TypeORM implementation of IPaymentRepository
 *
 * MAPPER PATTERN:
 *   toDomain()  — converts ORM entity → domain entity
 *   toEntity()  — converts domain entity → ORM entity
 *
 * WHY separate mappers:
 *   The domain entity (Payment) has business logic.
 *   The ORM entity (PaymentEntity) has TypeORM decorators.
 *   They must not be the same class — that would pollute the domain
 *   with infrastructure concerns.
 */

import { injectable }    from 'tsyringe';
import { DataSource, Repository } from 'typeorm';
import { Payment }       from '../../../domain/entities/Payment';
import { IPaymentRepository } from '../../../domain/repositories/IPaymentRepository';
import { PaymentEntity } from '../entities/PaymentEntity';
import { PaymentStatus } from '../../../domain/value-objects/PaymentStatus';
import { Money }         from '../../../domain/value-objects/Money';
import {
  PaginationParams, PaginatedResult, createPaginatedResult,
} from '../../../shared/types/Pagination';

@injectable()
export class PaymentRepository implements IPaymentRepository {
  private repo!: Repository<PaymentEntity>;

  async initialize(dataSource: DataSource): Promise<void> {
    this.repo = dataSource.getRepository(PaymentEntity);
  }

  async findById(id: string): Promise<Payment | null> {
    const e = await this.repo.findOne({ where: { id } });
    return e ? this.toDomain(e) : null;
  }

  async findByIdempotencyKey(key: string): Promise<Payment | null> {
    const e = await this.repo.findOne({ where: { idempotencyKey: key } });
    return e ? this.toDomain(e) : null;
  }

  async findAll(
    filters:    { status?: PaymentStatus },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Payment>> {
    const qb = this.repo.createQueryBuilder('p');
    if (filters.status) qb.where('p.status = :status', { status: filters.status });

    const [entities, total] = await qb
      .orderBy(`p.${pagination.sortBy ?? 'createdAt'}`, pagination.sortOrder ?? 'DESC')
      .skip((pagination.page - 1) * pagination.limit)
      .take(pagination.limit)
      .getManyAndCount();

    return createPaginatedResult(entities.map(this.toDomain.bind(this)), total, pagination);
  }

  async save(payment: Payment): Promise<void> {
    await this.repo.save(this.toEntity(payment));
  }

  async update(payment: Payment): Promise<void> {
    await this.repo.save(this.toEntity(payment));
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  // ── Mappers ──────────────────────────────────────────────────
  private toDomain(e: PaymentEntity): Payment {
    return Payment.reconstitute({
      id:             e.id,
      amount:         Money.fromCents(Number(e.amountCents), e.currency),
      currency:       e.currency,
      status:         e.status,
      idempotencyKey: e.idempotencyKey,
      metadata:       e.metadata ?? undefined,
      failureReason:  e.failureReason ?? undefined,
      processedAt:    e.processedAt ?? undefined,
      createdAt:      e.createdAt,
      updatedAt:      e.updatedAt,
    });
  }

  private toEntity(p: Payment): PaymentEntity {
    const e       = new PaymentEntity();
    e.id             = p.id;
    e.amountCents    = p.amount.amount;
    e.currency       = p.currency;
    e.status         = p.status;
    e.idempotencyKey = p.idempotencyKey;
    e.metadata       = p.metadata ?? null;
    e.failureReason  = p.failureReason ?? null;
    e.processedAt    = p.processedAt ?? null;
    return e;
  }
}
