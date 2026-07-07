import { AppError, ErrorCode } from './AppError';

// Business rule violations → 422 Unprocessable Entity
export class DomainError extends AppError {
  readonly statusCode    = 422;
  readonly isOperational = true;

  constructor(code: ErrorCode, message: string, context?: Record<string, unknown>) {
    super(code, message, context);
  }

  // ── Static factory methods keep call sites clean ──────────────
  static paymentNotFound(id: string): DomainError {
    return new DomainError(ErrorCode.PAYMENT_NOT_FOUND, `Payment ${id} not found`, { id });
  }

  static paymentAlreadyProcessed(id: string): DomainError {
    return new DomainError(
      ErrorCode.PAYMENT_ALREADY_PROCESSED,
      `Payment ${id} was already processed`,
      { id },
    );
  }

  static insufficientFunds(available: number, requested: number): DomainError {
    return new DomainError(ErrorCode.INSUFFICIENT_FUNDS, 'Insufficient funds', {
      available,
      requested,
    });
  }

  static invalidAmount(amount: number): DomainError {
    return new DomainError(ErrorCode.INVALID_AMOUNT, `Invalid amount: ${amount}`, { amount });
  }

  static refundExceedsAmount(refund: number, original: number): DomainError {
    return new DomainError(
      ErrorCode.REFUND_EXCEEDS_AMOUNT,
      `Refund ${refund} exceeds original ${original}`,
      { refund, original },
    );
  }

  static transactionNotFound(id: string): DomainError {
    return new DomainError(ErrorCode.TRANSACTION_NOT_FOUND, `Transaction ${id} not found`, { id });
  }

  static webhookInvalidSignature(): DomainError {
    return new DomainError(
      ErrorCode.WEBHOOK_INVALID_SIGNATURE,
      'Webhook signature verification failed',
    );
  }
}
