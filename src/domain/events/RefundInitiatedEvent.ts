import { DomainEvent } from './DomainEvent';
import { Money }       from '../value-objects/Money';

export class RefundInitiatedEvent extends DomainEvent {
  readonly eventType = 'refund.initiated';

  constructor(
    public readonly refundId:  string,
    public readonly paymentId: string,
    public readonly amount:    Money,
  ) {
    super(refundId);
  }
}
