/**
 * Webhook Routes
 *
 * WHY raw body capture?
 *   HMAC signature verification requires the EXACT bytes that were sent.
 *   express.json() parses the body into an object — losing byte fidelity.
 *
 *   We capture raw chunks in the 'data' event BEFORE any JSON parsing,
 *   concatenate them with Buffer.concat(), and attach to req.rawBody.
 *   Then we parse JSON from those same bytes.
 *
 *   This is a classic Node.js streams pattern with Buffers.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { container }        from 'tsyringe';
import { WebhookController }from '../controllers/WebhookController';

const router = Router();

// POST /api/v1/webhook — no auth (payment gateway calls this)
router.post(
  '/webhook',
  // Middleware: capture raw body before parsing
  (req: Request, _res: Response, next: NextFunction) => {
    const chunks: Buffer[] = [];

    req.on('data', (chunk: Buffer) => chunks.push(chunk));

    req.on('end', () => {
      // Concatenate all chunks into a single Buffer
      (req as Request & { rawBody: Buffer }).rawBody = Buffer.concat(chunks);

      try {
        req.body = JSON.parse(
          (req as Request & { rawBody: Buffer }).rawBody.toString('utf8'),
        );
      } catch {
        req.body = {};
      }

      next();
    });

    req.on('error', next);
  },
  (req: Request, res: Response, next: NextFunction) => {
    container.resolve(WebhookController).handle(req, res, next);
  },
);

export default router;
