/** Reads one piece of text from an outside service's data. The error never repeats the data. */
export function readText(data: unknown, field: string): string {
  const value = (data as Record<string, unknown> | null)?.[field];
  if (typeof value !== "string" || !value) {
    throw new Error(`Gmail's data has no ${field}.`);
  }
  return value;
}
