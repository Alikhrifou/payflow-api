import { z } from 'zod';

export const RefundPaymentSchema = z.object({
  paymentId: z.string().uuid(),
  amount:    z.number().positive(),
  reason:    z.string().min(3).max(500),
});

export type RefundPaymentDto = z.infer<typeof RefundPaymentSchema>;
