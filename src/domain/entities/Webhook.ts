import { v4 as uuidv4 } from 'uuid';

export type WebhookEventType =
  | 'payment.completed'
  | 'payment.failed'
  | 'refund.completed'
  | 'refund.failed';

export type WebhookStatus = 'PENDING' | 'DELIVERED' | 'FAILED';

export interface WebhookProps {
  id:             string;
  eventType:      WebhookEventType;
  payload:        Record<string, unknown>;
  endpoint:       string;
  status:         WebhookStatus;
  attempts:       number;
  lastAttemptAt?: Date;
  createdAt:      Date;
}

export class Webhook {
  private constructor(private props: WebhookProps) {}

  static create(
    eventType: WebhookEventType,
    payload:   Record<string, unknown>,
    endpoint:  string,
  ): Webhook {
    return new Webhook({
      id: uuidv4(),
      eventType,
      payload,
      endpoint,
      status:    'PENDING',
      attempts:  0,
      createdAt: new Date(),
    });
  }

  static reconstitute(props: WebhookProps): Webhook {
    return new Webhook(props);
  }

  recordAttempt(success: boolean): void {
    this.props.attempts++;
    this.props.lastAttemptAt = new Date();
    this.props.status        = success ? 'DELIVERED' : 'FAILED';
  }

  // Max 5 retries
  canRetry(): boolean {
    return this.props.status === 'FAILED' && this.props.attempts < 5;
  }

  get id():            string            { return this.props.id; }
  get eventType():     WebhookEventType  { return this.props.eventType; }
  get payload():       Record<string, unknown> { return this.props.payload; }
  get endpoint():      string            { return this.props.endpoint; }
  get status():        WebhookStatus     { return this.props.status; }
  get attempts():      number            { return this.props.attempts; }
  get createdAt():     Date              { return this.props.createdAt; }
}
