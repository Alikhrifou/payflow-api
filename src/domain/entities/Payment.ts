/**
 * Payment — Core Domain Entity
 *
 * ENTITY: Has a unique identity (id), can change state over time,
 * compared by identity — not by value.
 *
 * KEY DESIGN PRINCIPLES:
 *   - Private constructor → factory method enforces invariants
 *   - ALL business rules live here (not in controllers or services)
 *   - Getters only → external code cannot mutate internal state directly
 *   - Domain events recorded internally → dispatched after DB save
 *   - No imports from Express, TypeORM, Redis → pure domain logic
 *
 * TYPESCRIPT CONCEPTS:
 *   - Private constructor + static factory methods
 *   - Readonly getters (controlled access to internal state)
 *   - Optional properties
 */

import { v4 as uuidv4 } from 'uuid';
import { Money }                from '../value-objects/Money';
import { PaymentStatus, assertTransition } from '../value-objects/PaymentStatus';
import { DomainEvent }          from '../events/DomainEvent';
import { PaymentCreatedEvent }  from '../events/PaymentCreatedEvent';
import { PaymentProcessedEvent }from '../events/PaymentProcessedEvent';

export interface PaymentProps {
  id:              string;
  amount:          Money;
  currency:        string;
  status:          PaymentStatus;
  idempotencyKey:  string;
  metadata?:       Record<string, string>;
  failureReason?:  string;
  processedAt?:    Date;
  createdAt:       Date;
  updatedAt:       Date;
}

export class Payment {
  private _events: DomainEvent[] = [];

  private constructor(private props: PaymentProps) {}

  // ── Factory: create a NEW payment ───────────────────────────────
  static create(
    amount:          Money,
    idempotencyKey:  string,
    metadata?:       Record<string, string>,
  ): Payment {
    const payment = new Payment({
      id: uuidv4(),
      amount,
      currency: amount.currency.code,
      status: PaymentStatus.PENDING,
      idempotencyKey,
      metadata,
      createdAt:  new Date(),
      updatedAt:  new Date(),
    });
    payment._events.push(new PaymentCreatedEvent(payment.id, amount));
    return payment;
  }

  // ── Factory: reconstitute from DB (no events — already happened) ─
  static reconstitute(props: PaymentProps): Payment {
    return new Payment(props);
  }

  // ── State transitions ────────────────────────────────────────────
  startProcessing(): void {
    assertTransition(this.props.status, PaymentStatus.PROCESSING);
    this.props.status    = PaymentStatus.PROCESSING;
    this.props.updatedAt = new Date();
  }

  complete(): void {
    assertTransition(this.props.status, PaymentStatus.COMPLETED);
    this.props.status      = PaymentStatus.COMPLETED;
    this.props.processedAt = new Date();
    this.props.updatedAt   = new Date();
    this._events.push(new PaymentProcessedEvent(this.props.id, this.props.amount));
  }

  fail(reason: string): void {
    assertTransition(this.props.status, PaymentStatus.FAILED);
    this.props.status        = PaymentStatus.FAILED;
    this.props.failureReason = reason;
    this.props.updatedAt     = new Date();
  }

  cancel(): void {
    assertTransition(this.props.status, PaymentStatus.CANCELLED);
    this.props.status    = PaymentStatus.CANCELLED;
    this.props.updatedAt = new Date();
  }

  markRefunded(): void {
    assertTransition(this.props.status, PaymentStatus.REFUNDED);
    this.props.status    = PaymentStatus.REFUNDED;
    this.props.updatedAt = new Date();
  }

  markPartiallyRefunded(): void {
    assertTransition(this.props.status, PaymentStatus.PARTIALLY_REFUNDED);
    this.props.status    = PaymentStatus.PARTIALLY_REFUNDED;
    this.props.updatedAt = new Date();
  }

  // ── Getters ──────────────────────────────────────────────────────
  get id():             string                         { return this.props.id; }
  get amount():         Money                          { return this.props.amount; }
  get status():         PaymentStatus                  { return this.props.status; }
  get currency():       string                         { return this.props.currency; }
  get idempotencyKey(): string                         { return this.props.idempotencyKey; }
  get metadata():       Record<string, string> | undefined { return this.props.metadata; }
  get failureReason():  string | undefined             { return this.props.failureReason; }
  get processedAt():    Date | undefined               { return this.props.processedAt; }
  get createdAt():      Date                           { return this.props.createdAt; }
  get updatedAt():      Date                           { return this.props.updatedAt; }

  // ── Domain events ─────────────────────────────────────────────
  // Pull clears internal list — call ONCE after saving to DB
  pullDomainEvents(): DomainEvent[] {
    const events  = [...this._events];
    this._events = [];
    return events;
  }
}
