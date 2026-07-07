/**
 * @Log() — Method Decorator
 *
 * ═══════════════════════════════════════════════════════════════
 *  HOW DECORATORS WORK
 * ═══════════════════════════════════════════════════════════════
 * A method decorator is a function called at CLASS DEFINITION time
 * (not at runtime). It receives:
 *
 *   target      → the class prototype
 *   propertyKey → the method name as a string
 *   descriptor  → PropertyDescriptor that wraps the method
 *
 * We swap descriptor.value with our wrapper function.
 * Every call to the original method now goes through the wrapper.
 *
 * @Log({ logArgs: true, logTime: true }) → logs arguments + duration
 * @Log()                                 → logs start/end + duration
 * ═══════════════════════════════════════════════════════════════
 */

import { Logger } from '../utils/Logger';

interface LogOptions {
  logArgs?:   boolean;   // log method arguments
  logResult?: boolean;   // log return value
  logTime?:   boolean;   // log execution time (default: true)
}

export function Log(options: LogOptions = { logTime: true }): MethodDecorator {
  return function (
    target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ): PropertyDescriptor {
    const original  = descriptor.value as (...args: unknown[]) => unknown;
    const className  = target.constructor.name;
    const methodName = String(propertyKey);
    const label      = `[${className}.${methodName}]`;

    descriptor.value = async function (...args: unknown[]) {
      const logger = Logger.getInstance();
      const start  = Date.now();

      logger.debug(`${label} called`, options.logArgs ? { args } : undefined);

      try {
        const result = await original.apply(this, args);
        const ms     = Date.now() - start;

        if (options.logTime)   logger.debug(`${label} done in ${ms}ms`);
        if (options.logResult) logger.debug(`${label} result`, { result });

        return result;
      } catch (error) {
        logger.error(`${label} failed after ${Date.now() - start}ms`, error as Error);
        throw error;
      }
    };

    return descriptor;
  };
}
