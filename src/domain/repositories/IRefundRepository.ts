import { Refund } from '../entities/Refund';

export interface IRefundRepository {
  findById(id: string): Promise<Refund | null>;
  findByPaymentId(paymentId: string): Promise<Refund[]>;
  save(refund: Refund): Promise<void>;
  update(refund: Refund): Promise<void>;
}
