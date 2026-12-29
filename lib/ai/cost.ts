import type { ProviderMetadata } from "ai";

/** What OpenRouter charged for these requests, in US dollars, or null if it didn't say for all of them. */
export function totalCost(
  requests: (ProviderMetadata | undefined)[],
): number | null {
  const costs = requests.map(readCost);
  return costs.every((cost) => cost !== null)
    ? costs.reduce((total, cost) => total + cost, 0)
    : null;
}

function readCost(metadata: ProviderMetadata | undefined): number | null {
  const usage = metadata?.openrouter?.usage as { cost?: number } | undefined;
  return usage?.cost ?? null;
}
