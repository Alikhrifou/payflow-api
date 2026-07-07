/**
 * Money — Value Object
 *
 * WHY: Floating point arithmetic is DANGEROUS for money.
 *   0.1 + 0.2 === 0.30000000000000004  ← JavaScript
 *
 * SOLUTION: Store amounts as INTEGERS (smallest currency unit).
 *   $10.99  →  stored as 1099 (cents)
 *   ¥500    →  stored as 500  (yen has no decimals)
 *
 * All arithmetic is done on integers → no floating point errors.
 *
 * TYPESCRIPT CONCEPTS:
 *   - All-readonly immutable class
 *   - Factory methods (fromDecimal / fromCents)
 *   - Private constructor enforces invariants before creation
 */

import { Currency } from './Currency';
import { DomainError } from '../../shared/errors/DomainError';

export class Money {
  private constructor(
    // Amount in smallest currency unit (e.g., cents for USD)
    public readonly amount:   number,
    public readonly currency: Currency,
  ) {
    if (!Number.isInteger(amount)) throw DomainError.invalidAmount(amount);
    if (amount < 0)                throw DomainError.invalidAmount(amount);
  }

  // Create from human-readable decimal: Money.fromDecimal(10.99, 'USD')
  static fromDecimal(amount: number, currencyCode: string): Money {
    const currency = Currency.of(currencyCode);
    const factor   = Math.pow(10, currency.decimals);
    const integer  = Math.round(amount * factor);
    return new Money(integer, currency);
  }

  // Create from stored integer cents: Money.fromCents(1099, 'USD')
  static fromCents(cents: number, currencyCode: string): Money {
    return new Money(cents, Currency.of(currencyCode));
  }

  // Returns decimal for display / API responses
  toDecimal(): number {
    return this.amount / Math.pow(10, this.currency.decimals);
  }

  add(other: Money): Money {
    this.guardSameCurrency(other);
    return new Money(this.amount + other.amount, this.currency);
  }

  subtract(other: Money): Money {
    this.guardSameCurrency(other);
    if (other.amount > this.amount) {
      throw DomainError.insufficientFunds(this.toDecimal(), other.toDecimal());
    }
    return new Money(this.amount - other.amount, this.currency);
  }

  isGreaterThan(other: Money): boolean {
    this.guardSameCurrency(other);
    return this.amount > other.amount;
  }

  isZero():          boolean { return this.amount === 0; }
  equals(other: Money): boolean {
    return this.amount === other.amount && this.currency.equals(other.currency);
  }

  private guardSameCurrency(other: Money): void {
    if (!this.currency.equals(other.currency)) {
      throw new Error(`Currency mismatch: ${this.currency.code} vs ${other.currency.code}`);
    }
  }

  toString(): string {
    return `${this.toDecimal().toFixed(this.currency.decimals)} ${this.currency.code}`;
  }
}
