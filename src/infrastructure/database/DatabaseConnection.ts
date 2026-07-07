/**
 * DatabaseConnection — TypeORM + PostgreSQL
 *
 * Manages the connection pool. Singleton DataSource shared across the process.
 *
 * CONNECTION POOL:
 *   Every DB query needs a connection. Creating a TCP connection takes ~5ms.
 *   A pool keeps N connections open and reuses them.
 *   max: 20 → up to 20 concurrent queries at once.
 *
 * synchronize: true in development auto-creates/alters tables from entity decorators.
 * NEVER use synchronize: true in production (use migrations instead).
 */

import { DataSource } from 'typeorm';
import { PaymentEntity }     from './entities/PaymentEntity';
import { TransactionEntity } from './entities/TransactionEntity';
import { RefundEntity }      from './entities/RefundEntity';
import { WebhookEntity }     from './entities/WebhookEntity';
import { Logger }            from '../../shared/utils/Logger';

export class DatabaseConnection {
  private static dataSource: DataSource;
  private static readonly logger = Logger.getInstance();

  static async getConnection(): Promise<DataSource> {
    if (this.dataSource?.isInitialized) return this.dataSource;

    this.dataSource = new DataSource({
      type:     'postgres',
      host:     process.env['DB_HOST']     ?? 'localhost',
      port:     parseInt(process.env['DB_PORT'] ?? '5432'),
      username: process.env['DB_USER']     ?? 'payflow',
      password: process.env['DB_PASSWORD'] ?? 'secret',
      database: process.env['DB_NAME']     ?? 'payflow',
      entities: [PaymentEntity, TransactionEntity, RefundEntity, WebhookEntity],
      // Auto-create tables from entity decorators (dev only!)
      synchronize: process.env['NODE_ENV'] !== 'production',
      logging:     process.env['NODE_ENV'] === 'development',
      extra: {
        max:                    20,    // max pool connections
        idleTimeoutMillis:      30_000,
        connectionTimeoutMillis: 2_000,
      },
    });

    await this.dataSource.initialize();
    this.logger.info('Database connected');
    return this.dataSource;
  }

  static async closeConnection(): Promise<void> {
    if (this.dataSource?.isInitialized) {
      await this.dataSource.destroy();
      this.logger.info('Database disconnected');
    }
  }
}
