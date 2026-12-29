import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { databaseUrl } from "./connection";

function createPool(): Pool {
  const pool = new Pool({ connectionString: databaseUrl(), max: 5 });
  // Without this, losing an idle connection would crash the app.
  pool.on("error", (error) => {
    console.error("Lost an idle database connection:", error.message);
  });
  return pool;
}

// Next.js reloads modules while you develop. Keeping the pool on globalThis
// means a reload reuses it instead of opening another one.
const shared = globalThis as typeof globalThis & { dbPool?: Pool };
shared.dbPool ??= createPool();

/** The one shared database connection pool. Use this for every query. */
export const db = drizzle({ client: shared.dbPool });
