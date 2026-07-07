import { Request, Response, NextFunction } from 'express';
import { injectable, inject }   from 'tsyringe';
import { ProcessWebhookUseCase }from '../../../application/use-cases/ProcessWebhookUseCase';
import { TOKENS }               from '../../../container/tokens';

@injectable()
export class WebhookController {
  constructor(
    @inject(TOKENS.ProcessWebhookUseCase)
    private readonly processWebhook: ProcessWebhookUseCase,
  ) {}

  handle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const signature = req.headers['x-webhook-signature'] as string | undefined;
      if (!signature) {
        res.status(400).json({ error: 'Missing X-Webhook-Signature header' });
        return;
      }

      // rawBody is attached by the raw body capture middleware (see webhook.routes.ts)
      const rawBody = (req as Request & { rawBody: Buffer }).rawBody;

      await this.processWebhook.execute({
        rawBody,
        signature,
        eventType: (req.body as Record<string, unknown>)['type'] as string ?? '',
        payload:   req.body as Record<string, unknown>,
      });

      res.status(200).json({ received: true });
    } catch (err) {
      next(err);
    }
  };
}
