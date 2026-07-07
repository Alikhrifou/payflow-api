/**
 * @Cache(ttl) — Method Decorator
 *
 * Caches the return value in Redis.
 * Key = ClassName:methodName:JSON(args)
 *
 * On cache HIT  → return cached JSON without calling the method.
 * On cache MISS → call the method, store result, return it.
 *
 * TYPESCRIPT CONCEPTS:
 *   - Decorator factory (returns a decorator)
 *   - Lazy import (avoids circular dependency with CacheService)
 */

export function Cache(ttlSeconds = 60): MethodDecorator {
  return function (
    target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ): PropertyDescriptor {
    const original   = descriptor.value as (...args: unknown[]) => Promise<unknown>;
    const className  = target.constructor.name;
    const methodName = String(propertyKey);

    descriptor.value = async function (...args: unknown[]) {
      // Lazy import prevents circular-dependency issues at module load time
      const { CacheService } = await import('../../infrastructure/cache/CacheService');
      const cache = CacheService.getInstance();

      const key    = `${className}:${methodName}:${JSON.stringify(args)}`;
      const cached = await cache.get(key);

      if (cached !== null) return JSON.parse(cached) as unknown;

      const result = await original.apply(this, args);
      await cache.set(key, JSON.stringify(result), ttlSeconds);
      return result;
    };

    return descriptor;
  };
}
