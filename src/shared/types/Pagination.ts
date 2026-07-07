/**
 * Pagination types
 *
 * TYPESCRIPT CONCEPTS:
 *   - Generic interfaces  (PaginatedResult<T>)
 *   - Readonly utility type
 *   - Generic factory function
 */

export interface PaginationParams {
  readonly page:       number;
  readonly limit:      number;
  readonly sortBy?:    string;
  readonly sortOrder?: 'ASC' | 'DESC';
}

export interface PaginatedResult<T> {
  readonly data:       ReadonlyArray<T>;
  readonly total:      number;
  readonly page:       number;
  readonly limit:      number;
  readonly totalPages: number;
  readonly hasNext:    boolean;
  readonly hasPrev:    boolean;
}

export function createPaginatedResult<T>(
  data: T[],
  total: number,
  params: PaginationParams,
): PaginatedResult<T> {
  const totalPages = Math.ceil(total / params.limit);
  return {
    data,
    total,
    page:       params.page,
    limit:      params.limit,
    totalPages,
    hasNext:    params.page < totalPages,
    hasPrev:    params.page > 1,
  };
}
