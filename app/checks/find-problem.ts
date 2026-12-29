import "server-only";
import { headers } from "next/headers";
import { missingSettings } from "@/lib/settings";
import { hasPassword } from "@/lib/shared-password";

/** Why a check can't run, or null when it can. */
export async function findProblem(needed: string[]): Promise<string | null> {
  // Next.js advises checking here too, and not relying on proxy.ts alone.
  if (!hasPassword(await headers())) {
    return "Reload the page and enter the password.";
  }

  const missing = missingSettings(needed);
  return missing.length > 0 ? `Missing settings: ${missing.join(", ")}.` : null;
}
