/**
 * The short code for a database problem, such as 42P01 for a missing table.
 * Log this and not the whole error, because that repeats what was being saved.
 */
export function databaseCode(error: unknown): string {
  const { cause } = (error ?? {}) as { cause?: { code?: string } };
  return cause?.code ?? "no code";
}
