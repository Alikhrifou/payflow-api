/**
 * Auth Middleware — Simple HMAC token verification
 *
 * Format: Authorization: Bearer {base64url(payload)}.{base64url(signature)}
 *
 * In a production system, use jsonwebtoken (JWT) with RS256 or use
 * a dedicated auth service (Auth0, Cognito, etc.).
 * This implementation shows the concept without heavy libraries.
 *
 * SECURITY NOTE:
 *   - timingSafeEqual prevents timing attacks on signature comparison
 *   - Signature covers the payload bytes — tampered payload → invalid sig
 */

import { Request, Response, NextFunction } from 'express';
import { createHmac, timingSafeEqual }     from 'crypto';
import { HttpError }                       from '../../../shared/errors/HttpError';

// Extend Express Request to carry the decoded user
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: string };
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers['authorization'];

  if (!header?.startsWith('Bearer ')) {
    next(HttpError.unauthorized('Missing or invalid Authorization header'));
    return;
  }

  const token = header.slice(7);

  try {
    const [payloadB64, sigB64] = token.split('.');
    if (!payloadB64 || !sigB64) throw new Error('Malformed token');

    const secret     = process.env['JWT_SECRET'] ?? 'dev-jwt-secret';
    const expectedSig = createHmac('sha256', secret).update(payloadB64).digest('base64url');

    const expected = Buffer.from(expectedSig, 'base64url');
    const provided = Buffer.from(sigB64, 'base64url');

    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      throw new Error('Invalid signature');
    }

    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    req.user = decoded as { id: string; role: string };
    next();
  } catch {
    next(HttpError.unauthorized('Invalid or expired token'));
  }
}

// Utility: generate a test token  (use in dev / Postman)
export function generateToken(userId: string, role: string): string {
  const secret  = process.env['JWT_SECRET'] ?? 'dev-jwt-secret';
  const payload = Buffer.from(JSON.stringify({ id: userId, role })).toString('base64url');
  const sig     = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
