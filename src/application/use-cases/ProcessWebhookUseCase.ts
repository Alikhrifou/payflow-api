/**
 * ProcessWebhookUseCase
 *
 * ═══════════════════════════════════════════════════════════════
 *  BUFFER — Webhook Signature Verification
 * ═══════════════════════════════════════════════════════════════
 *
 * Payment gateways sign webhook bodies with HMAC-SHA256.
 * To verify, you compute HMAC of the RAW request body bytes.
 *
 * WHY we need the raw Buffer, NOT parsed JSON:
 *   JSON.stringify(JSON.parse(body)) !== body (key order may change)
 *   The HMAC must match byte-for-byte — re-serializing breaks it.
 *
 * Buffer.from(rawBody) keeps the exact bytes sent by the gateway.
 *
 * timingSafeEqual() compares in CONSTANT TIME.
 *   Regular === comparison stops at the first differing byte.
 *   An attacker can measure response time to guess the signature byte by byte.
 *   Constant-time comparison prevents this timing attack.
 * ═══════════════════════════════════════════════════════════════
 */

import { injectable, inject }   from 'tsyringe';
import { createHmac, timingSafeEqual } from 'crypto';
import { IUseCase }             from '../interfaces/IUseCase';
import { IPaymentRepository }   from '../../domain/repositories/IPaymentRepository';
import { IWebhookRepository }   from '../../domain/repositories/IWebhookRepository';
import { PaymentStatus }        from '../../domain/value-objects/PaymentStatus';
import { DomainError }          from '../../shared/errors/DomainError';
import { Logger }               from '../../shared/utils/Logger';
import { TOKENS }               from '../../container/tokens';

export interface ProcessWebhookInput {
  rawBody:   Buffer;               // Raw bytes — used for HMAC verification
  signature: string;               // From X-Webhook-Signature header
  eventType: string;
  payload:   Record<string, unknown>;
}

@injectable()
export class ProcessWebhookUseCase implements IUseCase<ProcessWebhookInput, void> {
  private readonly logger        = Logger.getInstance();
  private readonly webhookSecret = process.env['WEBHOOK_SECRET'] ?? 'dev-webhook-secret';

  constructor(
    @inject(TOKENS.PaymentRepository) private readonly paymentRepo: IPaymentRepository,
    @inject(TOKENS.WebhookRepository) private readonly webhookRepo: IWebhookRepository,
  ) {}

  async execute(input: ProcessWebhookInput): Promise<void> {
    // ── 1. Verify signature ──────────────────────────────────────
    this.verifySignature(input.rawBody, input.signature);

    const paymentId = input.payload['paymentId'] as string | undefined;
    if (!paymentId) {
      this.logger.warn('Webhook missing paymentId', { eventType: input.eventType });
      return;
    }

    const payment = await this.paymentRepo.findById(paymentId);
    if (!payment) {
      this.logger.warn('Webhook for unknown payment', { paymentId });
      return;
    }

    // ── 2. Handle event ──────────────────────────────────────────
    switch (input.eventType) {
      case 'payment.succeeded':
        if (payment.status === PaymentStatus.PROCESSING) {
          payment.complete();
          await this.paymentRepo.update(payment);
        }
        break;

      case 'payment.failed': {
        if (payment.status === PaymentStatus.PROCESSING) {
          const reason = (input.payload['failureReason'] as string) ?? 'Gateway declined';
          payment.fail(reason);
          await this.paymentRepo.update(payment);
        }
        break;
      }

      default:
        this.logger.warn('Unhandled webhook event type', { eventType: input.eventType });
    }

    this.logger.info('Webhook processed', { eventType: input.eventType, paymentId });
  }

  private verifySignature(rawBody: Buffer, signature: string): void {
    // Compute expected HMAC from the raw bytes
    const expected = createHmac('sha256', this.webhookSecret)
      .update(rawBody)        // Buffer passed directly — exact bytes
      .digest('hex');

    const expectedBuf  = Buffer.from(expected, 'hex');
    const signatureBuf = Buffer.from(signature, 'hex');

    if (expectedBuf.length !== signatureBuf.length) {
      throw DomainError.webhookInvalidSignature();
    }

    // timingSafeEqual: constant-time comparison (prevents timing attacks)
    if (!timingSafeEqual(expectedBuf, signatureBuf)) {
      throw DomainError.webhookInvalidSignature();
    }
  }
}
