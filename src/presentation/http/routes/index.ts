import { Router }        from 'express';
import paymentRoutes     from './payment.routes';
import transactionRoutes from './transaction.routes';
import webhookRoutes     from './webhook.routes';

const router = Router();

// Health check (no auth — used by Docker/k8s probes)
router.get('/health', (_req, res) => {
  res.json({
    status:    'ok',
    pid:       process.pid,
    uptime:    process.uptime(),
    memory:    process.memoryUsage(),
    timestamp: new Date().toISOString(),
  });
});

router.use('/payments',   paymentRoutes);
router.use('/',           transactionRoutes);
router.use('/',           webhookRoutes);

export default router;
