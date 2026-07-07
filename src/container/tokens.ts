/**
 * DI Tokens
 *
 * Symbols instead of strings prevent collisions between tokens.
 * Symbol.for('X') returns the SAME symbol every time across modules.
 *
 * Extracted to a separate file to avoid circular imports:
 *   Use cases need TOKENS → Container provides TOKENS
 *   If TOKENS lived in Container.ts, use cases would import Container,
 *   and Container imports use cases → circular dependency.
 */

export const TOKENS = {
  // Repositories
  PaymentRepository:           Symbol.for('PaymentRepository'),
  TransactionRepository:       Symbol.for('TransactionRepository'),
  RefundRepository:            Symbol.for('RefundRepository'),
  WebhookRepository:           Symbol.for('WebhookRepository'),

  // Infrastructure services
  CacheService:                Symbol.for('CacheService'),
  PaymentPublisher:            Symbol.for('PaymentPublisher'),
  EventEmitter:                Symbol.for('EventEmitter'),
  WorkerPool:                  Symbol.for('WorkerPool'),

  // Use cases
  CreatePaymentUseCase:        Symbol.for('CreatePaymentUseCase'),
  ProcessPaymentUseCase:       Symbol.for('ProcessPaymentUseCase'),
  RefundPaymentUseCase:        Symbol.for('RefundPaymentUseCase'),
  GetTransactionHistoryUseCase:Symbol.for('GetTransactionHistoryUseCase'),
  ProcessWebhookUseCase:       Symbol.for('ProcessWebhookUseCase'),
} as const;
