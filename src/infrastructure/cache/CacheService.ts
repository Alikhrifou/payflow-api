import { injectable } from 'tsyringe';
import Redis from 'ioredis';
import { RedisClient } from './RedisClient';

// Interface — allows testing with an in-memory mock
export interface ICacheService {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  // Atomic increment + auto-expire — used for rate limiting
  increment(key: string, ttlSeconds: number): Promise<number>;
}

@injectable()
export class CacheService implements ICacheService {
  // Static singleton for use in @Cache decorator (which can't use DI)
  private static _instance: CacheService;
  private readonly redis: Redis;

  constructor() {
    this.redis = RedisClient.getInstance();
  }

  static getInstance(): CacheService {
    if (!CacheService._instance) CacheService._instance = new CacheService();
    return CacheService._instance;
  }

  async get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.redis.setex(key, ttlSeconds, value);
    } else {
      await this.redis.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async exists(key: string): Promise<boolean> {
    return (await this.redis.exists(key)) === 1;
  }

  /**
   * Atomic increment with TTL
   *
   * WHY Lua script?
   *   INCR + EXPIRE are two separate commands.
   *   Between them, another request could INCR but miss the EXPIRE.
   *   A Lua script runs ATOMICALLY — Redis executes it without interruption.
   *
   * Returns the new counter value.
   */
  async increment(key: string, ttlSeconds: number): Promise<number> {
    const script = `
      local count = redis.call('INCR', KEYS[1])
      if count == 1 then
        redis.call('EXPIRE', KEYS[1], ARGV[1])
      end
      return count
    `;
    return this.redis.eval(script, 1, key, String(ttlSeconds)) as Promise<number>;
  }
}
