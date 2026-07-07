/**
 * Global Error Handler Middleware
 *
 * Express error-handling middleware has EXACTLY 4 parameters: (err, req, res, next).
 * Express detects it by the parameter count — DO NOT remove `_next`.
 *
 * All thrown errors flow here automatically:
 *   throw new DomainError(...)  → caught by Express → lands here
 *   throw new HttpError(...)    → caught by Express → lands here
 *   Any unhandled rejection     → caught by Express → lands here
 *
 * STRATEGY:
 *   AppError  → structured JSON response with status code from the error
 *   Unknown   → 500 (hide internals in production, show message in dev)
 */

import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../shared/errors/AppError';
import { Logger }   from '../../../shared/utils/Logger';

const logger = Logger.getInstance();

export function errorHandler(
  error:  Error,
  req:    Request,
  res:    Response,
  _next:  NextFunction, // Required 4th param — do not remove
): void {
  if (error instanceof AppError) {
    if (!error.isOperational) {
      // Programming bug — log everything
      logger.error('Non-operational AppError', error, { method: req.method, url: req.url });
    }

    res.status(error.statusCode).json({
      success: false,
      error:   error.toJSON(),
    });
    return;
  }

  // Completely unknown error
  logger.error('Unhandled error', error, { method: req.method, url: req.url });

  res.status(500).json({
    success: false,
    error: {
      code:    'INTERNAL_ERROR',
      message: process.env['NODE_ENV'] === 'production'
        ? 'An internal error occurred'
        : error.message,
    },
  });
}
