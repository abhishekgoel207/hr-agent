import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { connectionUrl } from "../postgres/address";
import { createPool } from "../postgres/pool";

const MAX_CONNECTIONS = 5;

// Next.js reloads modules while you develop. Keeping the pool on globalThis
// means a reload reuses it instead of opening another one.
const shared = globalThis as typeof globalThis & { dbPool?: Pool };

/**
 * The records database, through the one shared connection pool. Use this for every query on it.
 * The pool is made on first use, so a page can handle a missing or wrong address.
 */
export function getDb() {
  shared.dbPool ??= createPool(connectionUrl("DATABASE_URL"), MAX_CONNECTIONS);
  return drizzle({ client: shared.dbPool });
}
