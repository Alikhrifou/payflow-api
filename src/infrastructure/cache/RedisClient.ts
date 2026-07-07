/**
 * Redis Client (ioredis)
 *
 * Redis is used in this project for:
 *   1. Idempotency key storage      (24h TTL)
 *   2. Rate limiting counters        (sliding window)
 *   3. Response caching             (@Cache decorator)
 *
 * WHY ioredis vs node-redis:
 *   ioredis has built-in reconnect strategies, cluster support, and Lua scripting.
 *
 * ASYNC PATTERN: Event-driven connection lifecycle.
 * ioredis reconnects automatically on disconnect.
 */

import Redis from 'ioredis';
import { Logger } from '../../shared/utils/Logger';

export class RedisClient {
  private static instance: Redis;
  private static readonly logger = Logger.getInstance();

  static getInstance(): Redis {
    if (!this.instance) {
      this.instance = new Redis({
        host:                  process.env['REDIS_HOST'] ?? 'localhost',
        port:                  parseInt(process.env['REDIS_PORT'] ?? '6379'),
        maxRetriesPerRequest:  3,
        connectionName:        'payflow-api',
        // Reconnect with exponential backoff, give up after 10 attempts
        retryStrategy: (times: number) => {
          if (times > 10) return null;               // Stop retrying
          return Math.min(times * 100, 3_000);       // 100ms → 3s
        },
      });

      this.instance.on('connect',      () => this.logger.info('Redis connected'));
      this.instance.on('reconnecting', () => this.logger.warn('Redis reconnecting...'));
      this.instance.on('error', (e: Error) => this.logger.error('Redis error', e));
    }
    return this.instance;
  }

  static async disconnect(): Promise<void> {
    if (this.instance) {
      await this.instance.quit();
      this.logger.info('Redis disconnected');
    }
  }
}
