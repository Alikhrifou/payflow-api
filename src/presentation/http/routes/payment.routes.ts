import { Router, Request, Response, NextFunction } from 'express';
import { container }          from 'tsyringe';
import { PaymentController }  from '../controllers/PaymentController';
import { RefundPaymentUseCase } from '../../../application/use-cases/RefundPaymentUseCase';
import { RefundPaymentSchema }  from '../../../application/dtos/RefundPaymentDto';
import { authenticate }       from '../middleware/Auth';
import { paymentRateLimiter } from '../middleware/RateLimiter';
import { HttpError }          from '../../../shared/errors/HttpError';
import { TOKENS }             from '../../../container/tokens';

const router = Router();

router.use(authenticate);
router.use(paymentRateLimiter);

// POST /api/v1/payments
router.post('/', (req: Request, res: Response, next: NextFunction) => {
  container.resolve(PaymentController).create(req, res, next);
});

// POST /api/v1/payments/:paymentId/process
router.post('/:paymentId/process', (req: Request, res: Response, next: NextFunction) => {
  container.resolve(PaymentController).process(req, res, next);
});

// POST /api/v1/payments/:paymentId/refund
router.post('/:paymentId/refund', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = RefundPaymentSchema.safeParse({
      paymentId: req.params['paymentId'],
      ...req.body,
    });
    if (!parsed.success) {
      throw HttpError.validationError(
        parsed.error.issues.reduce<Record<string, string>>((a, i) => {
          a[i.path.join('.')] = i.message;
          return a;
        }, {}),
      );
    }

    const useCase = container.resolve(TOKENS.RefundPaymentUseCase) as RefundPaymentUseCase;
    const result  = await useCase.execute(parsed.data);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
