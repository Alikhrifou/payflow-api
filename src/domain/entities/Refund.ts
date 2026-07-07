import { v4 as uuidv4 } from 'uuid';
import { Money } from '../value-objects/Money';

export type RefundStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface RefundProps {
  id:        string;
  paymentId: string;
  amount:    Money;
  reason:    string;
  status:    RefundStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class Refund {
  private constructor(private props: RefundProps) {}

  static create(paymentId: string, amount: Money, reason: string): Refund {
    return new Refund({
      id: uuidv4(),
      paymentId,
      amount,
      reason,
      status:    'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static reconstitute(props: RefundProps): Refund {
    return new Refund(props);
  }

  complete(): void {
    this.props.status    = 'COMPLETED';
    this.props.updatedAt = new Date();
  }

  fail(): void {
    this.props.status    = 'FAILED';
    this.props.updatedAt = new Date();
  }

  get id():        string       { return this.props.id; }
  get paymentId(): string       { return this.props.paymentId; }
  get amount():    Money        { return this.props.amount; }
  get reason():    string       { return this.props.reason; }
  get status():    RefundStatus { return this.props.status; }
  get createdAt(): Date         { return this.props.createdAt; }
  get updatedAt(): Date         { return this.props.updatedAt; }
}
