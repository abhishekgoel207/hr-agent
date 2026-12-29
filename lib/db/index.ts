import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { databaseUrl } from "./connection";

// Gives up when the database doesn't answer, so a page never loads forever.
const timeLimit = 5000;

function createPool(): Pool {
  const pool = new Pool({
    connectionString: databaseUrl(),
    max: 5,
    connectionTimeoutMillis: timeLimit,
    query_timeout: timeLimit,
  });
  // Without this, losing an idle connection would crash the app.
  pool.on("error", (error) => {
    console.error("Lost an idle database connection:", error.message);
  });
  return pool;
}

// Next.js reloads modules while you develop. Keeping the pool on globalThis
// means a reload reuses it instead of opening another one.
const shared = globalThis as typeof globalThis & { dbPool?: Pool };

/**
 * The database, through the one shared connection pool. Use this for every query.
 * The pool is made on first use, so a page can handle a missing or wrong address.
 */
export function getDb() {
  shared.dbPool ??= createPool();
  return drizzle({ client: shared.dbPool });
}
