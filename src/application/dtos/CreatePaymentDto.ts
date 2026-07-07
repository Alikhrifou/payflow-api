/**
 * CreatePaymentDto — Zod Schema + Inferred Type
 *
 * ═══════════════════════════════════════════════════════════════
 *  TYPE INFERENCE WITH ZOD
 * ═══════════════════════════════════════════════════════════════
 *
 * Traditional approach (two sources of truth):
 *   interface CreatePaymentDto { amount: number; currency: string }
 *   validate(data) { if (!data.amount) throw ... }
 *
 * Zod approach (ONE source of truth):
 *   const schema = z.object({ amount: z.number(), currency: z.string() })
 *   type CreatePaymentDto = z.infer<typeof schema>   ← TYPE INFERENCE
 *
 * z.infer<T> extracts the TypeScript type from a Zod schema.
 * Runtime validation and compile-time types are always in sync.
 * ═══════════════════════════════════════════════════════════════
 */

import { z } from 'zod';

export const CreatePaymentSchema = z.object({
  amount: z
    .number()
    .positive('Amount must be positive')
    .max(1_000_000, 'Amount exceeds maximum ($1,000,000)'),

  currency: z.enum(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY']),

  // idempotencyKey: client-generated UUID prevents duplicate charges on retry
  idempotencyKey: z
    .string()
    .uuid('Idempotency key must be a valid UUID'),

  metadata: z.record(z.string()).optional(),
});

// TYPE INFERENCE: CreatePaymentDto is DERIVED from the schema.
// No manual interface needed.
export type CreatePaymentDto = z.infer<typeof CreatePaymentSchema>;
