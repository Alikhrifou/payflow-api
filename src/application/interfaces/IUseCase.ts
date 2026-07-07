/**
 * IUseCase<Input, Output>
 *
 * Generic interface for ALL use cases in the application layer.
 *
 * WHY: Every use case looks the same from the outside.
 * Controllers don't care which use case they're calling.
 * You could swap implementations for testing with zero friction.
 *
 * TYPESCRIPT CONCEPTS:
 *   - Generic interface with two type parameters
 *   - Forces a consistent API: always `execute(input) → Promise<output>`
 */

export interface IUseCase<TInput, TOutput> {
  execute(input: TInput): Promise<TOutput>;
}
