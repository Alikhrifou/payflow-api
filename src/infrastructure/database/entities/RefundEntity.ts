import { Entity, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity('refunds')
@Index(['paymentId'])
export class RefundEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'payment_id', type: 'uuid' })
  paymentId!: string;

  @Column({ type: 'bigint', name: 'amount_cents' })
  amountCents!: number;

  @Column({ length: 3 })
  currency!: string;

  @Column({ type: 'text' })
  reason!: string;

  @Column({ length: 20, default: 'PENDING' })
  status!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
