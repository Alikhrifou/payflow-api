/**
 * @Validate(schema) — Method Decorator
 *
 * Validates the FIRST argument of a method against a Zod schema.
 * Throws HttpError.validationError if the input doesn't match.
 *
 * TYPESCRIPT CONCEPTS:
 *   - Generic Zod schema type ZodSchema<T>
 *   - z.infer<typeof schema> — TYPE INFERENCE from a validation schema
 *     (one definition = both runtime validation AND compile-time type)
 */

import { ZodSchema } from 'zod';
import { HttpError } from '../errors/HttpError';

export function Validate<T>(schema: ZodSchema<T>): MethodDecorator {
  return function (
    _target: object,
    _propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ): PropertyDescriptor {
    const original = descriptor.value as (dto: T, ...rest: unknown[]) => Promise<unknown>;

    descriptor.value = async function (dto: unknown, ...rest: unknown[]) {
      const result = schema.safeParse(dto);

      if (!result.success) {
        // Convert Zod error array → flat key/message map
        const details = result.error.issues.reduce<Record<string, string>>((acc, issue) => {
          acc[issue.path.join('.')] = issue.message;
          return acc;
        }, {});
        throw HttpError.validationError(details);
      }

      return original.apply(this, [result.data, ...rest]);
    };

    return descriptor;
  };
}

// Re-export zod for convenience at decorator usage sites
export { z } from 'zod';
