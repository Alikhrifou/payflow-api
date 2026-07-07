import { z } from 'zod';

export const ProcessPaymentSchema = z.object({
  paymentId: z.string().uuid(),
});

export type ProcessPaymentDto = z.infer<typeof ProcessPaymentSchema>;
