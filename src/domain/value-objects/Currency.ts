/**
 * Currency — Value Object
 *
 * VALUE OBJECT: Immutable, no identity, compared by value.
 *
 * TYPESCRIPT CONCEPTS:
 *   - String literal union type (CurrencyCode)
 *   - Record<K, V> utility type
 *   - Private constructor (force use of factory method)
 */

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY';

// Record maps each currency to its decimal precision
// JPY has 0 decimal places; all others have 2
export const CURRENCY_DECIMALS: Record<CurrencyCode, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  CAD: 2,
  AUD: 2,
  JPY: 0,
};

export class Currency {
  private constructor(
    public readonly code:     CurrencyCode,
    public readonly decimals: number,
  ) {}

  static of(code: string): Currency {
    if (!(code in CURRENCY_DECIMALS)) {
      throw new Error(`Unsupported currency: ${code}`);
    }
    const c = code as CurrencyCode;
    return new Currency(c, CURRENCY_DECIMALS[c]);
  }

  equals(other: Currency): boolean {
    return this.code === other.code;
  }

  toString(): string { return this.code; }
}
