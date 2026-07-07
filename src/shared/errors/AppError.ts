/**
 * Centralized error codes + base AppError class
 *
 * PATTERN: Error hierarchy
 *   AppError (abstract base)
 *     └── DomainError   (business rule violations → 422)
 *     └── HttpError     (HTTP-level errors → 400/401/403/429)
 *
 * WHY: A single instanceof AppError check in the error handler
 * middleware can handle every error type uniformly.
 *
 * TYPESCRIPT CONCEPTS:
 *   - Abstract classes
 *   - Enums
 *   - Readonly properties
 */

export enum ErrorCode {
  // Domain
  PAYMENT_NOT_FOUND          = 'PAYMENT_NOT_FOUND',
  PAYMENT_ALREADY_PROCESSED  = 'PAYMENT_ALREADY_PROCESSED',
  INSUFFICIENT_FUNDS         = 'INSUFFICIENT_FUNDS',
  INVALID_AMOUNT             = 'INVALID_AMOUNT',
  INVALID_CURRENCY           = 'INVALID_CURRENCY',
  REFUND_EXCEEDS_AMOUNT      = 'REFUND_EXCEEDS_AMOUNT',
  TRANSACTION_NOT_FOUND      = 'TRANSACTION_NOT_FOUND',
  WEBHOOK_INVALID_SIGNATURE  = 'WEBHOOK_INVALID_SIGNATURE',

  // HTTP / Application
  VALIDATION_ERROR           = 'VALIDATION_ERROR',
  UNAUTHORIZED               = 'UNAUTHORIZED',
  FORBIDDEN                  = 'FORBIDDEN',
  NOT_FOUND                  = 'NOT_FOUND',
  RATE_LIMIT_EXCEEDED        = 'RATE_LIMIT_EXCEEDED',
  IDEMPOTENCY_CONFLICT       = 'IDEMPOTENCY_CONFLICT',

  // Infrastructure
  DATABASE_ERROR             = 'DATABASE_ERROR',
  CACHE_ERROR                = 'CACHE_ERROR',
  QUEUE_ERROR                = 'QUEUE_ERROR',
}

export abstract class AppError extends Error {
  abstract readonly statusCode: number;

  // true  = expected / operational (known business/user errors)
  // false = programming bug (should never happen)
  abstract readonly isOperational: boolean;

  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly context?: Record<string, unknown>,
  ) {
    super(message);
    this.name = this.constructor.name;
    // Fix prototype chain for TypeScript class inheritance
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name:       this.name,
      code:       this.code,
      message:    this.message,
      statusCode: this.statusCode,
      ...(this.context && { context: this.context }),
    };
  }
}
