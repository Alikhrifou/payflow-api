/**
 * IPaymentRepository — Repository Interface
 *
 * ═══════════════════════════════════════════════════════════════
 *  DEPENDENCY INVERSION PRINCIPLE (the D in SOLID)
 * ═══════════════════════════════════════════════════════════════
 *
 * The domain layer defines THIS interface.
 * The infrastructure layer provides a CONCRETE implementation.
 *
 * Use cases depend on IPaymentRepository (the abstraction).
 * They never import PostgreSQLPaymentRepository directly.
 *
 * WHY:
 *   - Swap PostgreSQL for MongoDB without touching a single use case
 *   - Tests inject an in-memory mock repository
 *   - Domain stays framework-agnostic and independently testable
 * ═══════════════════════════════════════════════════════════════
 */

import { Payment } from '../entities/Payment';
import { PaymentStatus } from '../value-objects/PaymentStatus';
import { PaginationParams, PaginatedResult } from '../../shared/types/Pagination';

export interface IPaymentRepository {
  findById(id: string): Promise<Payment | null>;
  findByIdempotencyKey(key: string): Promise<Payment | null>;
  findAll(
    filters:    { status?: PaymentStatus },
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Payment>>;
  save(payment: Payment): Promise<void>;
  update(payment: Payment): Promise<void>;
  delete(id: string): Promise<void>;
}
