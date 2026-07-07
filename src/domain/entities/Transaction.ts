import { v4 as uuidv4 } from 'uuid';
import { Money } from '../value-objects/Money';

export type TransactionType = 'CHARGE' | 'REFUND' | 'PARTIAL_REFUND';

export interface TransactionProps {
  id:                   string;
  paymentId:            string;
  type:                 TransactionType;
  amount:               Money;
  gatewayTransactionId?: string;
  gatewayResponse?:     Record<string, unknown>;
  createdAt:            Date;
}

export class Transaction {
  private constructor(private readonly props: TransactionProps) {}

  static create(
    paymentId:            string,
    type:                 TransactionType,
    amount:               Money,
    gatewayTransactionId?: string,
    gatewayResponse?:     Record<string, unknown>,
  ): Transaction {
    return new Transaction({
      id: uuidv4(),
      paymentId,
      type,
      amount,
      gatewayTransactionId,
      gatewayResponse,
      createdAt: new Date(),
    });
  }

  static reconstitute(props: TransactionProps): Transaction {
    return new Transaction(props);
  }

  get id():                    string                         { return this.props.id; }
  get paymentId():             string                         { return this.props.paymentId; }
  get type():                  TransactionType                { return this.props.type; }
  get amount():                Money                          { return this.props.amount; }
  get gatewayTransactionId():  string | undefined             { return this.props.gatewayTransactionId; }
  get gatewayResponse():       Record<string, unknown> | undefined { return this.props.gatewayResponse; }
  get createdAt():             Date                           { return this.props.createdAt; }
}
