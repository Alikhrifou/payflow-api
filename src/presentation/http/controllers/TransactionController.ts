/**
 * TransactionController
 *
 * Includes a streaming CSV export endpoint:
 *   DB → [Readable stream] → [CSV Transform] → [HTTP Response (Writable)]
 *
 * pipeline() from 'stream/promises' automatically:
 *   - Forwards errors from any stream to a single catch
 *   - Cleans up streams on error or completion (no memory leaks)
 */

import { Request, Response, NextFunction }  from 'express';
import { injectable, inject }              from 'tsyringe';
import { Readable }                        from 'stream';
import { pipeline }                        from 'stream/promises';
import { GetTransactionHistoryUseCase }    from '../../../application/use-cases/GetTransactionHistoryUseCase';
import { ITransactionRepository }          from '../../../domain/repositories/ITransactionRepository';
import { TransactionToCsvTransform }       from '../../../infrastructure/streams/TransactionReportStream';
import { TOKENS }                          from '../../../container/tokens';

@injectable()
export class TransactionController {
  constructor(
    @inject(TOKENS.GetTransactionHistoryUseCase)
    private readonly getHistory: GetTransactionHistoryUseCase,
    @inject(TOKENS.TransactionRepository)
    private readonly transactionRepo: ITransactionRepository,
  ) {}

  getHistory_ = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { paymentId } = req.params;
      if (!paymentId) {
        res.status(400).json({ success: false, error: { message: 'paymentId required' } });
        return;
      }
      const page  = Math.max(1,   parseInt((req.query['page']  as string) ?? '1'));
      const limit = Math.min(100, parseInt((req.query['limit'] as string) ?? '20'));

      const result = await this.getHistory.execute({ paymentId, pagination: { page, limit } });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  };

  /**
   * GET /api/v1/export/csv
   *
   * Streams ALL transactions as a CSV file — never loads all rows into RAM.
   *
   * PIPELINE:
   *   DB chunks → [Readable] → [TransactionToCsvTransform] → [res (HTTP Writable)]
   *
   * pipeline() manages backpressure automatically:
   *   - If the HTTP client is slow (slow download), the DB reads pause
   *   - No buffer overflow, no memory spike
   */
  exportCsv = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
      res.setHeader('Transfer-Encoding', 'chunked');

      const csvTransform = new TransactionToCsvTransform();

      // Create a Readable in object mode that we feed manually
      const readable = new Readable({ objectMode: true, read() {} });

      // Start pipeline BEFORE feeding data
      const pipelinePromise = pipeline(readable, csvTransform, res);

      // Feed chunks from DB into the readable stream
      await this.transactionRepo.streamAll(async (transactions) => {
        readable.push(transactions);        // Push Transaction[] into stream
      });
      readable.push(null);                   // Signal: no more data

      await pipelinePromise;
    } catch (err) {
      next(err);
    }
  };
}
