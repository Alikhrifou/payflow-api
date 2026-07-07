import {
  Entity, PrimaryColumn, Column,
  CreateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { PaymentEntity } from './PaymentEntity';

@Entity('transactions')
@Index(['paymentId'])
export class TransactionEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'payment_id', type: 'uuid' })
  paymentId!: string;

  @ManyToOne(() => PaymentEntity)
  @JoinColumn({ name: 'payment_id' })
  payment!: PaymentEntity;

  @Column({ length: 20 })
  type!: string;

  @Column({ type: 'bigint', name: 'amount_cents' })
  amountCents!: number;

  @Column({ length: 3 })
  currency!: string;

  @Column({ name: 'gateway_transaction_id', nullable: true })
  gatewayTransactionId!: string | null;

  @Column({ name: 'gateway_response', type: 'jsonb', nullable: true })
  gatewayResponse!: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
