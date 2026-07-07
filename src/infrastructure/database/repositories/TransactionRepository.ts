import { injectable }   from 'tsyringe';
import { DataSource, Repository } from 'typeorm';
import { Transaction }  from '../../../domain/entities/Transaction';
import { ITransactionRepository } from '../../../domain/repositories/ITransactionRepository';
import { TransactionEntity } from '../entities/TransactionEntity';
import { Money }        from '../../../domain/value-objects/Money';
import {
  PaginationParams, PaginatedResult, createPaginatedResult,
} from '../../../shared/types/Pagination';

@injectable()
export class TransactionRepository implements ITransactionRepository {
  private repo!: Repository<TransactionEntity>;

  async initialize(dataSource: DataSource): Promise<void> {
    this.repo = dataSource.getRepository(TransactionEntity);
  }

  async findById(id: string): Promise<Transaction | null> {
    const e = await this.repo.findOne({ where: { id } });
    return e ? this.toDomain(e) : null;
  }

  async findByPaymentId(
    paymentId:  string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Transaction>> {
    const [entities, total] = await this.repo.findAndCount({
      where:  { paymentId },
      order:  { createdAt: 'DESC' },
      skip:   (pagination.page - 1) * pagination.limit,
      take:   pagination.limit,
    });
    return createPaginatedResult(entities.map(this.toDomain.bind(this)), total, pagination);
  }

  async save(transaction: Transaction): Promise<void> {
    await this.repo.save(this.toEntity(transaction));
  }

  /**
   * STREAMS — chunked DB reads
   *
   * WITHOUT streaming: fetch 1M rows → 500MB RAM → OOM crash
   * WITH    streaming: fetch 1000 rows at a time → ~5MB RAM → pipe to response
   *
   * We use cursor-based pagination (offset + take) to fetch chunks.
   * Each chunk is passed to onChunk, which can pipe it downstream.
   */
  async streamAll(onChunk: (transactions: Transaction[]) => Promise<void>): Promise<void> {
    const CHUNK = 1_000;
    let offset  = 0;

    for (;;) {
      const entities = await this.repo.find({
        order: { createdAt: 'ASC' },
        skip:  offset,
        take:  CHUNK,
      });

      if (entities.length === 0) break;

      await onChunk(entities.map(this.toDomain.bind(this)));
      offset += entities.length;

      if (entities.length < CHUNK) break; // Last chunk
    }
  }

  private toDomain(e: TransactionEntity): Transaction {
    return Transaction.reconstitute({
      id:                   e.id,
      paymentId:            e.paymentId,
      type:                 e.type as 'CHARGE' | 'REFUND' | 'PARTIAL_REFUND',
      amount:               Money.fromCents(Number(e.amountCents), e.currency),
      gatewayTransactionId: e.gatewayTransactionId ?? undefined,
      gatewayResponse:      e.gatewayResponse ?? undefined,
      createdAt:            e.createdAt,
    });
  }

  private toEntity(t: Transaction): TransactionEntity {
    const e             = new TransactionEntity();
    e.id                = t.id;
    e.paymentId         = t.paymentId;
    e.type              = t.type;
    e.amountCents       = t.amount.amount;
    e.currency          = t.amount.currency.code;
    e.gatewayTransactionId = t.gatewayTransactionId ?? null;
    e.gatewayResponse   = t.gatewayResponse ?? null;
    return e;
  }
}
