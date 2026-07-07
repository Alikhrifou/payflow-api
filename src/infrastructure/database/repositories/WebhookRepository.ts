import { injectable } from 'tsyringe';
import { DataSource, Repository } from 'typeorm';
import { Webhook }        from '../../../domain/entities/Webhook';
import { IWebhookRepository } from '../../../domain/repositories/IWebhookRepository';
import { WebhookEntity }  from '../entities/WebhookEntity';

@injectable()
export class WebhookRepository implements IWebhookRepository {
  private repo!: Repository<WebhookEntity>;

  async initialize(dataSource: DataSource): Promise<void> {
    this.repo = dataSource.getRepository(WebhookEntity);
  }

  async findById(id: string): Promise<Webhook | null> {
    const e = await this.repo.findOne({ where: { id } });
    return e ? this.toDomain(e) : null;
  }

  async findPendingWebhooks(): Promise<Webhook[]> {
    const entities = await this.repo.find({ where: { status: 'PENDING' } });
    return entities.map(this.toDomain.bind(this));
  }

  async save(webhook: Webhook):   Promise<void> { await this.repo.save(this.toEntity(webhook)); }
  async update(webhook: Webhook): Promise<void> { await this.repo.save(this.toEntity(webhook)); }

  private toDomain(e: WebhookEntity): Webhook {
    return Webhook.reconstitute({
      id:            e.id,
      eventType:     e.eventType as any,
      payload:       e.payload,
      endpoint:      e.endpoint,
      status:        e.status as any,
      attempts:      e.attempts,
      lastAttemptAt: e.lastAttemptAt ?? undefined,
      createdAt:     e.createdAt,
    });
  }

  private toEntity(w: Webhook): WebhookEntity {
    const e          = new WebhookEntity();
    e.id             = w.id;
    e.eventType      = w.eventType;
    e.payload        = w.payload;
    e.endpoint       = w.endpoint;
    e.status         = w.status;
    e.attempts       = w.attempts;
    e.lastAttemptAt  = null;
    return e;
  }
}
