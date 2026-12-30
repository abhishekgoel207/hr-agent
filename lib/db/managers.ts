import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from ".";
import { manager } from "./schema";

/** The one manager, until there is real sign-in. */
export async function findManager(email: string) {
  const [found] = await getDb()
    .select({ id: manager.id, fullName: manager.fullName })
    .from(manager)
    .where(and(eq(manager.email, email.toLowerCase()), eq(manager.isActive, true)));
  return found as typeof found | undefined;
}
