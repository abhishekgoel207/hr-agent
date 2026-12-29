import "./scripts/load-env";
import { defineConfig } from "drizzle-kit";
import { connectionUrl } from "./lib/postgres/address";

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: connectionUrl("DATABASE_URL") },
});
