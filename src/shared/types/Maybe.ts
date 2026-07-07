/**
 * Maybe<T> = Some<T> | None
 *
 * A safe wrapper for nullable values.
 * Eliminates the need to check for null/undefined manually at every call site.
 *
 * TYPESCRIPT CONCEPTS:
 *   - Generic class with private constructor (enforced factory methods)
 *   - Discriminated union (_tag)
 *   - Type guards
 */

export type Maybe<T> = Some<T> | None;

class Some<T> {
  readonly _tag = 'Some' as const;
  constructor(public readonly value: T) {}

  isSome(): this is Some<T>    { return true; }
  isNone(): this is None       { return false; }
  map<U>(fn: (v: T) => U): Maybe<U>        { return some(fn(this.value)); }
  flatMap<U>(fn: (v: T) => Maybe<U>): Maybe<U> { return fn(this.value); }
  getOrElse(_d: T): T                      { return this.value; }
}

class None {
  readonly _tag = 'None' as const;

  isSome(): this is Some<never> { return false; }
  isNone(): this is None        { return true;  }
  map<U>(_fn: (v: never) => U): Maybe<U>       { return none; }
  flatMap<U>(_fn: (v: never) => Maybe<U>): Maybe<U> { return none; }
  getOrElse<T>(d: T): T                        { return d; }
}

export const some         = <T>(value: T): Maybe<T>   => new Some(value);
export const none: Maybe<never>                        = new None();
export const fromNullable = <T>(v: T | null | undefined): Maybe<T> =>
  v == null ? none : some(v);
