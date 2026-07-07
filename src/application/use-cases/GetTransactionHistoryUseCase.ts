import { injectable, inject }     from 'tsyringe';
import { IUseCase }               from '../interfaces/IUseCase';
import { ITransactionRepository } from '../../domain/repositories/ITransactionRepository';
import { PaginationParams, PaginatedResult } from '../../shared/types/Pagination';
import { TOKENS }                 from '../../container/tokens';

export interface TransactionHistoryInput {
  paymentId:  string;
  pagination: PaginationParams;
}

// Utility type: Pick selects a subset of Transaction properties for the response
export interface TransactionSummary {
  id:        string;
  type:      string;
  amount:    number;
  currency:  string;
  createdAt: Date;
}

@injectable()
export class GetTransactionHistoryUseCase
  implements IUseCase<TransactionHistoryInput, PaginatedResult<TransactionSummary>>
{
  constructor(
    @inject(TOKENS.TransactionRepository)
    private readonly transactionRepo: ITransactionRepository,
  ) {}

  async execute(input: TransactionHistoryInput): Promise<PaginatedResult<TransactionSummary>> {
    const result = await this.transactionRepo.findByPaymentId(
      input.paymentId,
      input.pagination,
    );

    return {
      ...result,
      data: result.data.map((t) => ({
        id:        t.id,
        type:      t.type,
        amount:    t.amount.toDecimal(),
        currency:  t.amount.currency.code,
        createdAt: t.createdAt,
      })),
    };
  }
}
