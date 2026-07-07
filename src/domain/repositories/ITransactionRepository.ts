import { Transaction } from '../entities/Transaction';
import { PaginationParams, PaginatedResult } from '../../shared/types/Pagination';

export interface ITransactionRepository {
  findById(id: string): Promise<Transaction | null>;
  findByPaymentId(
    paymentId:  string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Transaction>>;
  save(transaction: Transaction): Promise<void>;

  /**
   * STREAM pattern: process ALL transactions in chunks.
   * Used for CSV export — avoids loading millions of rows into memory.
   *
   * onChunk receives batches of 1000 transactions at a time.
   */
  streamAll(onChunk: (transactions: Transaction[]) => Promise<void>): Promise<void>;
}
