import { Router, Request, Response, NextFunction } from 'express';
import { container }              from 'tsyringe';
import { TransactionController }  from '../controllers/TransactionController';
import { authenticate }           from '../middleware/Auth';

const router = Router();
router.use(authenticate);

// GET /api/v1/payments/:paymentId/transactions
router.get('/payments/:paymentId/transactions', (req: Request, res: Response, next: NextFunction) => {
  container.resolve(TransactionController).getHistory_(req, res, next);
});

// GET /api/v1/export/csv  (streaming CSV export — no auth to show stream pattern clearly)
router.get('/export/csv', (req: Request, res: Response, next: NextFunction) => {
  container.resolve(TransactionController).exportCsv(req, res, next);
});

export default router;
