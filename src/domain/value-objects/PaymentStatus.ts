/**
 * PaymentStatus — Finite State Machine
 *
 * PATTERN: FSM (Finite State Machine)
 * Each status knows which transitions are valid.
 * Invalid transitions throw immediately → business rules enforced at the type level.
 *
 * TYPESCRIPT CONCEPTS:
 *   - String enums
 *   - Record<K, V> for exhaustive transition map
 */

export enum PaymentStatus {
  PENDING              = 'PENDING',
  PROCESSING           = 'PROCESSING',
  COMPLETED            = 'COMPLETED',
  FAILED               = 'FAILED',
  REFUNDED             = 'REFUNDED',
  PARTIALLY_REFUNDED   = 'PARTIALLY_REFUNDED',
  CANCELLED            = 'CANCELLED',
}

// All valid transitions — every status MUST be listed (exhaustive Record)
const VALID: Record<PaymentStatus, PaymentStatus[]> = {
  [PaymentStatus.PENDING]:            [PaymentStatus.PROCESSING, PaymentStatus.CANCELLED],
  [PaymentStatus.PROCESSING]:         [PaymentStatus.COMPLETED,  PaymentStatus.FAILED],
  [PaymentStatus.COMPLETED]:          [PaymentStatus.REFUNDED,   PaymentStatus.PARTIALLY_REFUNDED],
  [PaymentStatus.FAILED]:             [PaymentStatus.PENDING],   // allow retry
  [PaymentStatus.REFUNDED]:           [],
  [PaymentStatus.PARTIALLY_REFUNDED]: [PaymentStatus.REFUNDED],
  [PaymentStatus.CANCELLED]:          [],
};

export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return VALID[from].includes(to);
}

export function assertTransition(from: PaymentStatus, to: PaymentStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid status transition: ${from} → ${to}`);
  }
}
