/**
 * PaymentController
 *
 * Controllers are THIN — they only:
 *   1. Parse & validate request data
 *   2. Call the use case
 *   3. Format the response
 *
 * NO business logic here. Business logic belongs in use cases + domain.
 */

import { Request, Response, NextFunction } from 'express';
import { injectable, inject }  from 'tsyringe';
import { CreatePaymentUseCase }  from '../../../application/use-cases/CreatePaymentUseCase';
import { ProcessPaymentUseCase } from '../../../application/use-cases/ProcessPaymentUseCase';
import { CreatePaymentSchema }   from '../../../application/dtos/CreatePaymentDto';
import { ProcessPaymentSchema }  from '../../../application/dtos/ProcessPaymentDto';
import { HttpError }             from '../../../shared/errors/HttpError';
import { TOKENS }                from '../../../container/tokens';

@injectable()
export class PaymentController {
  constructor(
    @inject(TOKENS.CreatePaymentUseCase)  private readonly createPayment:  CreatePaymentUseCase,
    @inject(TOKENS.ProcessPaymentUseCase) private readonly processPayment: ProcessPaymentUseCase,
  ) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = CreatePaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        throw HttpError.validationError(
          parsed.error.issues.reduce<Record<string, string>>((acc, i) => {
            acc[i.path.join('.')] = i.message;
            return acc;
          }, {}),
        );
      }

      const result = await this.createPayment.execute(parsed.data);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  };

  process = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = ProcessPaymentSchema.safeParse({ paymentId: req.params['paymentId'] });
      if (!parsed.success) throw HttpError.validationError({ paymentId: 'Invalid UUID' });

      const result = await this.processPayment.execute(parsed.data);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  };
}
