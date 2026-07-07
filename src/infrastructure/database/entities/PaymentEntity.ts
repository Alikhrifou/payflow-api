/**
 * PaymentEntity — TypeORM ORM Entity
 *
 * ═══════════════════════════════════════════════════════════════
 *  TYPEORM DECORATORS
 * ═══════════════════════════════════════════════════════════════
 *
 * @Entity('payments')     → maps class to 'payments' table
 * @PrimaryColumn()        → primary key column
 * @Column()               → regular column
 * @Index()                → creates a DB index for fast lookups
 * @CreateDateColumn()     → auto-set on INSERT
 * @UpdateDateColumn()     → auto-set on INSERT + UPDATE
 *
 * NOTE: This is an INFRASTRUCTURE entity — separate from the domain entity.
 * It's just a data container for the ORM. The domain Payment entity
 * contains the business logic. A mapper converts between them.
 * ═══════════════════════════════════════════════════════════════
 */

import {
  Entity, PrimaryColumn, Column,
  CreateDateColumn, UpdateDateColumn, Index,
} from 'typeorm';
import { PaymentStatus } from '../../../domain/value-objects/PaymentStatus';

@Entity('payments')
export class PaymentEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'bigint', name: 'amount_cents' })
  amountCents!: number;

  @Column({ length: 3 })
  currency!: string;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status!: PaymentStatus;

  @Column({ name: 'idempotency_key', unique: true })
  @Index()
  idempotencyKey!: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, string> | null;

  @Column({ name: 'failure_reason', type: 'text', nullable: true })
  failureReason!: string | null;

  @Column({ name: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
