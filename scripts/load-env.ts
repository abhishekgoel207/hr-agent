import { existsSync } from "node:fs";

// Next.js reads .env.local by itself. Scripts and Drizzle's commands don't,
// so they import this file before anything that needs DATABASE_URL.
if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}
