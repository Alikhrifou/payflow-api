import { injectable } from 'tsyringe';
import { Channel }   from 'amqplib';
import { RabbitMQConnection, EXCHANGES, ROUTING_KEYS } from '../RabbitMQConnection';
import { Logger }    from '../../../shared/utils/Logger';

export interface PaymentProcessMessage {
  paymentId: string;
  amount:    number;   // integer cents
  currency:  string;
}

// Interface for DI — controllers/consumers depend on this, not the concrete class
export interface IPaymentPublisher {
  publishPaymentProcess(message: PaymentProcessMessage): Promise<void>;
}

@injectable()
export class PaymentPublisher implements IPaymentPublisher {
  private channel?: Channel;
  private readonly logger = Logger.getInstance();

  async publishPaymentProcess(message: PaymentProcessMessage): Promise<void> {
    if (!this.channel) {
      this.channel = await RabbitMQConnection.getChannel();
    }

    // BUFFER: JSON.stringify → string → Buffer (raw bytes sent over network)
    // RabbitMQ transfers messages as binary — the consumer converts back with .toString()
    const content = Buffer.from(JSON.stringify(message));

    const ok = this.channel.publish(
      EXCHANGES.PAYMENT,
      ROUTING_KEYS.PAYMENT_PROCESS,
      content,
      {
        persistent:  true,                    // Survive broker restart
        contentType: 'application/json',
        timestamp:   Date.now(),
        messageId:   message.paymentId,       // Deduplication ID
      },
    );

    if (!ok) {
      this.logger.warn('Publish buffer full — backpressure from RabbitMQ', message);
    }
  }
}
