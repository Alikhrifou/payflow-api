/**
 * Redis-based Rate Limiter Middleware
 *
 * WHY Redis instead of in-memory?
 *   In-memory counters are per-PROCESS.
 *   With Cluster (4 workers), each worker has its own counter.
 *   An IP could send 4× the limit (one per worker) before being blocked.
 *
 *   Redis is SHARED across all workers/instances.
 *   Atomic INCR ensures consistent counting globally.
 *
 * ALGORITHM: Fixed window
 *   - Key: `rate_limit:{prefix}:{IP}` — expires after `windowSeconds`
 *   - Increment on each request
 *   - If counter > limit → 429 Too Many Requests
 */

import { Request, Response, NextFunction } from 'express';
import { CacheService }  from '../../../infrastructure/cache/CacheService';
import { HttpError }     from '../../../shared/errors/HttpError';

interface Options {
  windowSeconds: number;
  maxRequests:   number;
  keyPrefix?:    string;
}

export function rateLimiter(opts: Options) {
  const cache = CacheService.getInstance();

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const ip  = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const key = `rate_limit:${opts.keyPrefix ?? 'global'}:${ip}`;

    try {
      const count = await cache.increment(key, opts.windowSeconds);
      if (count > opts.maxRequests) {
        next(HttpError.rateLimitExceeded());
        return;
      }
    } catch {
      // Redis unavailable → fail open (allow request)
    }
    next();
  };
}

// Pre-configured limiters
export const globalRateLimiter = rateLimiter({
  windowSeconds: 60,
  maxRequests:   100,
  keyPrefix:     'global',
});

export const paymentRateLimiter = rateLimiter({
  windowSeconds: 60,
  maxRequests:   10,   // Stricter for payment endpoints
  keyPrefix:     'payment',
});
