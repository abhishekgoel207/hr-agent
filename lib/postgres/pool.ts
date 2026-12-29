import { Pool } from "pg";

// Gives up when the database doesn't answer, so a page never loads forever.
const timeLimit = 5000;

/** Opens up to `max` connections to one database, and shares them between queries. */
export function createPool(connectionString: string, max: number): Pool {
  const pool = new Pool({
    connectionString,
    max,
    connectionTimeoutMillis: timeLimit,
    query_timeout: timeLimit,
  });
  // Without this, losing an idle connection would crash the app.
  pool.on("error", (error) => {
    console.error("Lost an idle database connection:", error.message);
  });
  return pool;
}
