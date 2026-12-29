import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { createPool } from "../postgres/pool";
import { contextUrl } from "./address";

// Records and context share one small server, so this stays low.
const MAX_CONNECTIONS = 3;

// Kept on globalThis so that a reload while you develop reuses it.
const shared = globalThis as typeof globalThis & { contextPool?: Pool };

/**
 * The context database: what the agent knows. It has its own connection pool,
 * and no query may mix it with the records database.
 */
export function getContextDb() {
  shared.contextPool ??= createPool(contextUrl(), MAX_CONNECTIONS);
  return drizzle({ client: shared.contextPool });
}
