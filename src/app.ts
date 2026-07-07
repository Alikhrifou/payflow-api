/**
 * Express App Factory
 *
 * Separated from server.ts so:
 *   - Tests can import createApp() without starting a port listener
 *   - Cluster workers share the same app setup without re-running it
 */

import 'reflect-metadata';
import express from 'express';
import helmet  from 'helmet';
import cors    from 'cors';
import { requestLogger }   from './presentation/http/middleware/RequestLogger';
import { errorHandler }    from './presentation/http/middleware/ErrorHandler';
import { globalRateLimiter } from './presentation/http/middleware/RateLimiter';
import apiRoutes           from './presentation/http/routes/index';

export function createApp(): express.Application {
  const app = express();

  // ── Security headers (helmet sets X-Frame-Options, CSP, HSTS, etc.) ──
  app.use(helmet());

  // ── CORS ─────────────────────────────────────────────────────────────
  app.use(cors({
    origin:      process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:3000'],
    credentials: true,
  }));

  // ── Body parsing ──────────────────────────────────────────────────────
  // NOTE: webhook route does NOT use this — it captures raw bytes manually
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // ── HTTP request logging ──────────────────────────────────────────────
  app.use(requestLogger);

  // ── Global rate limiting (per IP) ────────────────────────────────────
  app.use('/api', globalRateLimiter);

  // ── Routes ────────────────────────────────────────────────────────────
  app.use('/api/v1', apiRoutes);

  // ── 404 catch-all ────────────────────────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });

  // ── Global error handler — MUST be last middleware ───────────────────
  app.use(errorHandler);

  return app;
}
