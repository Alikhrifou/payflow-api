/**
 * ═══════════════════════════════════════════════════════════════
 *  GENERICS + TYPE INFERENCE + DISCRIMINATED UNIONS
 * ═══════════════════════════════════════════════════════════════
 *
 * Result<T, E> is a functional pattern for representing success OR failure
 * WITHOUT throwing exceptions. This makes every possible outcome explicit
 * at the TYPE LEVEL — the compiler forces you to handle both cases.
 *
 * Instead of:
 *   try { const data = riskyOp() } catch(e) { ... }  ← error is invisible in signatures
 *
 * We do:
 *   const result = riskyOp()          // returns Result<Data, DomainError>
 *   if (result.isOk()) { result.value }
 *   else               { result.error }
 *
 * TYPESCRIPT CONCEPTS:
 *   - Generic type parameters <T, E extends Error>
 *   - Discriminated union (_tag: 'Ok' | 'Err')
 *   - Type guards (isOk / isErr narrow the union)
 *   - Conditional types + mapped types + `infer` in combineResults
 * ═══════════════════════════════════════════════════════════════
 */

export type Result<T, E extends Error = Error> = Ok<T, E> | Err<T, E>;

class Ok<T, E extends Error> {
  // Discriminant: TypeScript uses this literal type to narrow the union
  readonly _tag = 'Ok' as const;

  constructor(public readonly value: T) {}

  isOk(): this is Ok<T, E>  { return true;  }
  isErr(): this is Err<T, E> { return false; }

  // Transform the success value while keeping the error type
  map<U>(fn: (value: T) => U): Result<U, E> {
    return ok(fn(this.value));
  }

  // Chain Results — like Promise.then chains Promises
  flatMap<U>(fn: (value: T) => Result<U, E>): Result<U, E> {
    return fn(this.value);
  }

  getOrElse(_fallback: T): T { return this.value; }

  unwrap(): T { return this.value; }
}

class Err<T, E extends Error> {
  readonly _tag = 'Err' as const;

  constructor(public readonly error: E) {}

  isOk(): this is Ok<T, E>  { return false; }
  isErr(): this is Err<T, E> { return true;  }

  // Propagate the error — T becomes U, error stays E
  map<U>(_fn: (value: T) => U): Result<U, E> {
    return err(this.error);
  }

  flatMap<U>(_fn: (value: T) => Result<U, E>): Result<U, E> {
    return err(this.error);
  }

  getOrElse(fallback: T): T { return fallback; }

  unwrap(): never { throw this.error; }
}

// Factory functions — preferred over `new Ok()` directly
export const ok  = <T, E extends Error = Error>(value: T): Result<T, E> => new Ok<T, E>(value);
export const err = <T, E extends Error = Error>(error: E): Result<T, E> => new Err<T, E>(error);

// ─── ADVANCED: Combine multiple Results into one ──────────────────
// CONDITIONAL TYPES + MAPPED TYPES + `infer`
//
// Given: [Result<A, E>, Result<B, E>, Result<C, E>]
// Returns: Result<[A, B, C], E>
//
// The `infer` keyword extracts V from Result<V, Error>
// The mapped type [K in keyof T] iterates over the tuple indices

type UnwrapResults<T extends readonly Result<unknown, Error>[]> = {
  [K in keyof T]: T[K] extends Result<infer V, Error> ? V : never;
};

export function combineResults<T extends readonly Result<unknown, Error>[]>(
  results: T,
): Result<UnwrapResults<T>, Error> {
  for (const result of results) {
    if (result.isErr()) return err(result.error) as Result<UnwrapResults<T>, Error>;
  }
  return ok(results.map((r) => (r as Ok<unknown, Error>).value) as UnwrapResults<T>);
}
