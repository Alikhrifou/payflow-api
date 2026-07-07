import { DomainEvent } from './DomainEvent';
import { Money }       from '../value-objects/Money';

export class PaymentProcessedEvent extends DomainEvent {
  readonly eventType = 'payment.completed';

  constructor(paymentId: string, public readonly amount: Money) {
    super(paymentId);
  }
}
