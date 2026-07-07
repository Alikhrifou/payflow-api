import { injectable } from 'tsyringe';
import { DataSource, Repository } from 'typeorm';
import { Refund }        from '../../../domain/entities/Refund';
import { IRefundRepository } from '../../../domain/repositories/IRefundRepository';
import { RefundEntity }  from '../entities/RefundEntity';
import { Money }         from '../../../domain/value-objects/Money';

@injectable()
export class RefundRepository implements IRefundRepository {
  private repo!: Repository<RefundEntity>;

  async initialize(dataSource: DataSource): Promise<void> {
    this.repo = dataSource.getRepository(RefundEntity);
  }

  async findById(id: string): Promise<Refund | null> {
    const e = await this.repo.findOne({ where: { id } });
    return e ? this.toDomain(e) : null;
  }

  async findByPaymentId(paymentId: string): Promise<Refund[]> {
    const entities = await this.repo.find({ where: { paymentId } });
    return entities.map(this.toDomain.bind(this));
  }

  async save(refund: Refund):   Promise<void> { await this.repo.save(this.toEntity(refund)); }
  async update(refund: Refund): Promise<void> { await this.repo.save(this.toEntity(refund)); }

  private toDomain(e: RefundEntity): Refund {
    return Refund.reconstitute({
      id:        e.id,
      paymentId: e.paymentId,
      amount:    Money.fromCents(Number(e.amountCents), e.currency),
      reason:    e.reason,
      status:    e.status as 'PENDING' | 'COMPLETED' | 'FAILED',
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    });
  }

  private toEntity(r: Refund): RefundEntity {
    const e      = new RefundEntity();
    e.id         = r.id;
    e.paymentId  = r.paymentId;
    e.amountCents = r.amount.amount;
    e.currency   = r.amount.currency.code;
    e.reason     = r.reason;
    e.status     = r.status;
    return e;
  }
}
