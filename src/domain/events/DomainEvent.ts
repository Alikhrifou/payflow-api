/**
 * Domain Events — Base Class
 *
 * ═══════════════════════════════════════════════════════════════
 *  DOMAIN EVENTS
 * ═══════════════════════════════════════════════════════════════
 *
 * A Domain Event represents something that HAPPENED in the domain.
 * Events are immutable facts — they cannot be changed or undone.
 *
 * WHY:
 *   Payment entity emits 'payment.completed'
 *   → WebhookService listens → queues webhook delivery
 *   → EmailService listens   → sends receipt email
 *
 * The Payment entity knows NOTHING about Webhooks or Emails.
 * They're completely decoupled via events. Adding a new reaction
 * (e.g., AnalyticsService) requires zero changes to Payment.
 *
 * FLOW:
 *   1. Entity records event internally (pullDomainEvents)
 *   2. Use case saves entity to DB
 *   3. Use case calls eventEmitter.emit() with the events
 *   4. Registered handlers react asynchronously
 * ═══════════════════════════════════════════════════════════════
 */

export abstract class DomainEvent {
  public readonly occurredAt: Date;
  public readonly eventId:    string;

  constructor(public readonly aggregateId: string) {
    this.occurredAt = new Date();
    this.eventId    = `${this.constructor.name}-${aggregateId}-${Date.now()}`;
  }

  abstract get eventType(): string;
}
