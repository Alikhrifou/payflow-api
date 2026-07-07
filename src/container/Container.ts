/**
 * Dependency Injection Container Setup
 *
 * ═══════════════════════════════════════════════════════════════
 *  DEPENDENCY INJECTION
 * ═══════════════════════════════════════════════════════════════
 *
 * Instead of classes creating their own dependencies:
 *   constructor() { this.repo = new PostgreSQLPaymentRepository() } ← tightly coupled
 *
 * They DECLARE what they need, and the container PROVIDES it:
 *   constructor(@inject(TOKENS.PaymentRepository) private repo: IPaymentRepository) {}
 *
 * This file is the COMPOSITION ROOT — the one place in the entire
 * app where we wire together all the concrete implementations.
 *
 * WHY this matters:
 *   - Swap PostgreSQL for MongoDB → change ONE line here
 *   - Tests inject mock repositories → no DB needed for unit tests
 *   - Circular dependencies become obvious and fixable
 *
 * TSYRINGE uses decorators + reflect-metadata:
 *   @injectable()  → marks a class as injectable (DI-managed)
 *   @inject(token) → tells tsyringe which registered value to inject
 * ═══════════════════════════════════════════════════════════════
 */

import 'reflect-metadata';
import { container }        from 'tsyringe';
import { DataSource }       from 'typeorm';

// Repositories
import { PaymentRepository }     from '../infrastructure/database/repositories/PaymentRepository';
import { TransactionRepository } from '../infrastructure/database/repositories/TransactionRepository';
import { RefundRepository }      from '../infrastructure/database/repositories/RefundRepository';
import { WebhookRepository }     from '../infrastructure/database/repositories/WebhookRepository';

// Infrastructure services
import { CacheService }       from '../infrastructure/cache/CacheService';
import { PaymentPublisher }   from '../infrastructure/queue/publishers/PaymentPublisher';
import { DomainEventEmitter } from '../infrastructure/events/DomainEventEmitter';
import { WorkerPool }         from '../infrastructure/workers/WorkerPool';

// Use cases
import { CreatePaymentUseCase }          from '../application/use-cases/CreatePaymentUseCase';
import { ProcessPaymentUseCase }         from '../application/use-cases/ProcessPaymentUseCase';
import { RefundPaymentUseCase }          from '../application/use-cases/RefundPaymentUseCase';
import { GetTransactionHistoryUseCase }  from '../application/use-cases/GetTransactionHistoryUseCase';
import { ProcessWebhookUseCase }         from '../application/use-cases/ProcessWebhookUseCase';

// Controllers
import { PaymentController }     from '../presentation/http/controllers/PaymentController';
import { TransactionController } from '../presentation/http/controllers/TransactionController';
import { WebhookController }     from '../presentation/http/controllers/WebhookController';

import { TOKENS } from './tokens';

export { TOKENS };

export async function setupContainer(dataSource: DataSource): Promise<void> {

  // ── Repositories ─────────────────────────────────────────────────
  const paymentRepo = new PaymentRepository();
  await paymentRepo.initialize(dataSource);
  container.registerInstance(TOKENS.PaymentRepository, paymentRepo);

  const transactionRepo = new TransactionRepository();
  await transactionRepo.initialize(dataSource);
  container.registerInstance(TOKENS.TransactionRepository, transactionRepo);

  const refundRepo = new RefundRepository();
  await refundRepo.initialize(dataSource);
  container.registerInstance(TOKENS.RefundRepository, refundRepo);

  const webhookRepo = new WebhookRepository();
  await webhookRepo.initialize(dataSource);
  container.registerInstance(TOKENS.WebhookRepository, webhookRepo);

  // ── Infrastructure ────────────────────────────────────────────────
  const cache = new CacheService();
  container.registerInstance(TOKENS.CacheService, cache);

  const publisher = new PaymentPublisher();
  container.registerInstance(TOKENS.PaymentPublisher, publisher);

  const eventEmitter = new DomainEventEmitter();
  const webhookEndpoint = process.env['WEBHOOK_ENDPOINT'] ?? 'http://localhost:3001/webhook';
  eventEmitter.registerHandlers(webhookRepo, webhookEndpoint);
  container.registerInstance(TOKENS.EventEmitter, eventEmitter);

  const workerPool = new WorkerPool();
  await workerPool.initialize();
  container.registerInstance(TOKENS.WorkerPool, workerPool);

  // ── Use cases ─────────────────────────────────────────────────────
  container.register(TOKENS.CreatePaymentUseCase, {
    useFactory: () => new CreatePaymentUseCase(paymentRepo, cache, eventEmitter),
  });
  container.register(TOKENS.ProcessPaymentUseCase, {
    useFactory: () => new ProcessPaymentUseCase(paymentRepo, publisher),
  });
  container.register(TOKENS.RefundPaymentUseCase, {
    useFactory: () => new RefundPaymentUseCase(paymentRepo, refundRepo, transactionRepo, eventEmitter),
  });
  container.register(TOKENS.GetTransactionHistoryUseCase, {
    useFactory: () => new GetTransactionHistoryUseCase(transactionRepo),
  });
  container.register(TOKENS.ProcessWebhookUseCase, {
    useFactory: () => new ProcessWebhookUseCase(paymentRepo, webhookRepo),
  });

  // ── Controllers ───────────────────────────────────────────────────
  container.register(PaymentController, {
    useFactory: () => new PaymentController(
      container.resolve<CreatePaymentUseCase>(TOKENS.CreatePaymentUseCase),
      container.resolve<ProcessPaymentUseCase>(TOKENS.ProcessPaymentUseCase),
    ),
  });
  container.register(TransactionController, {
    useFactory: () => new TransactionController(
      container.resolve<GetTransactionHistoryUseCase>(TOKENS.GetTransactionHistoryUseCase),
      transactionRepo,
    ),
  });
  container.register(WebhookController, {
    useFactory: () => new WebhookController(
      container.resolve<ProcessWebhookUseCase>(TOKENS.ProcessWebhookUseCase),
    ),
  });
}
