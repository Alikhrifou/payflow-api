import { Webhook } from '../entities/Webhook';

export interface IWebhookRepository {
  findById(id: string): Promise<Webhook | null>;
  findPendingWebhooks(): Promise<Webhook[]>;
  save(webhook: Webhook): Promise<void>;
  update(webhook: Webhook): Promise<void>;
}
