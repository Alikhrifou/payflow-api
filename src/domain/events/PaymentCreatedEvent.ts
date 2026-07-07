import { DomainEvent } from './DomainEvent';
import { Money }       from '../value-objects/Money';

export class PaymentCreatedEvent extends DomainEvent {
  readonly eventType = 'payment.created';

  constructor(paymentId: string, public readonly amount: Money) {
    super(paymentId);
  }
}
