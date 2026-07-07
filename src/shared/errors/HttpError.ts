import { AppError, ErrorCode } from './AppError';

export class HttpError extends AppError {
  readonly isOperational = true;

  constructor(
    public readonly statusCode: number,
    code: ErrorCode,
    message: string,
    context?: Record<string, unknown>,
  ) {
    super(code, message, context);
  }

  static unauthorized(message = 'Unauthorized'): HttpError {
    return new HttpError(401, ErrorCode.UNAUTHORIZED, message);
  }

  static forbidden(message = 'Forbidden'): HttpError {
    return new HttpError(403, ErrorCode.FORBIDDEN, message);
  }

  static notFound(resource: string): HttpError {
    return new HttpError(404, ErrorCode.NOT_FOUND, `${resource} not found`);
  }

  static validationError(details: Record<string, unknown>): HttpError {
    return new HttpError(400, ErrorCode.VALIDATION_ERROR, 'Validation failed', details);
  }

  static rateLimitExceeded(): HttpError {
    return new HttpError(429, ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many requests');
  }

  static idempotencyConflict(key: string): HttpError {
    return new HttpError(409, ErrorCode.IDEMPOTENCY_CONFLICT, 'Duplicate request detected', {
      idempotencyKey: key,
    });
  }
}
