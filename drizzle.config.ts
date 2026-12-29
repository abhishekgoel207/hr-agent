import "./scripts/load-env";
import { defineConfig } from "drizzle-kit";
import { databaseUrl } from "./lib/db/connection";

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: databaseUrl() },
});
