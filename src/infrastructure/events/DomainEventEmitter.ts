/**
 * DomainEventEmitter
 *
 * ═══════════════════════════════════════════════════════════════
 *  EventEmitter — Node.js Core Pattern
 * ═══════════════════════════════════════════════════════════════
 *
 * EventEmitter is the backbone of Node.js event-driven architecture.
 * It implements the Observer / Pub-Sub pattern.
 *
 * emitter.on('event', handler)    → subscribe
 * emitter.emit('event', data)     → publish to ALL subscribers
 * emitter.once('event', handler)  → subscribe once only
 * emitter.off('event', handler)   → unsubscribe
 *
 * HOW DOMAIN EVENTS USE THIS:
 *
 *   1. Payment entity completes → records PaymentProcessedEvent internally
 *   2. Use case saves payment to DB
 *   3. Use case calls eventEmitter.emit('payment.completed', event)
 *   4. WebhookService handler fires → saves Webhook to DB
 *   5. WebhookConsumer picks up from queue → delivers to endpoint
 *
 * The Payment entity never imports WebhookService.
 * They're completely decoupled. Adding a new reaction is trivial.
 *
 * MEMORY MANAGEMENT NOTE:
 *   Every call to .on() adds a handler to a listener array.
 *   Forgetting to call .off() when a component unmounts → MEMORY LEAK.
 *   EventEmitter warns when listener count exceeds setMaxListeners(N).
 * ═══════════════════════════════════════════════════════════════
 */

import { EventEmitter }    from 'events';
import { injectable }      from 'tsyringe';
import { DomainEvent }     from '../../domain/events/DomainEvent';
import { IWebhookRepository } from '../../domain/repositories/IWebhookRepository';
import { Logger }          from '../../shared/utils/Logger';

export interface IDomainEventEmitter {
  emit(eventType: string, event: DomainEvent): boolean;
  on(eventType: string, handler: (event: DomainEvent) => void): void;
  off(eventType: string, handler: (event: DomainEvent) => void): void;
}

@injectable()
export class DomainEventEmitter implements IDomainEventEmitter {
  private readonly emitter = new EventEmitter();
  private readonly logger  = Logger.getInstance();

  constructor() {
    // Raise the default limit (10) — many services may listen to the same event
    this.emitter.setMaxListeners(50);
  }

  emit(eventType: string, event: DomainEvent): boolean {
    this.logger.debug(`Event emitted: ${eventType}`, { eventId: event.eventId });
    return this.emitter.emit(eventType, event);
  }

  on(eventType: string, handler: (event: DomainEvent) => void): void {
    this.emitter.on(eventType, handler);
  }

  off(eventType: string, handler: (event: DomainEvent) => void): void {
    this.emitter.off(eventType, handler);
  }

  // Register application-level event handlers
  registerHandlers(webhookRepo: IWebhookRepository, webhookEndpoint: string): void {
    // When a payment is completed → schedule webhook delivery
    this.on('payment.completed', async (event: DomainEvent) => {
      try {
        const { Webhook } = await import('../../domain/entities/Webhook');
        const webhook = Webhook.create(
          'payment.completed',
          { paymentId: event.aggregateId, occurredAt: event.occurredAt.toISOString() },
          webhookEndpoint,
        );
        await webhookRepo.save(webhook);
        this.logger.info('Webhook scheduled for payment.completed', {
          paymentId: event.aggregateId,
        });
      } catch (err) {
        this.logger.error('Failed to schedule webhook', err as Error);
      }
    });

    // When a refund is initiated → schedule webhook delivery
    this.on('refund.initiated', async (event: DomainEvent) => {
      try {
        const { Webhook } = await import('../../domain/entities/Webhook');
        const webhook = Webhook.create(
          'refund.completed',
          { refundId: event.aggregateId, occurredAt: event.occurredAt.toISOString() },
          webhookEndpoint,
        );
        await webhookRepo.save(webhook);
      } catch (err) {
        this.logger.error('Failed to schedule refund webhook', err as Error);
      }
    });
  }
}
