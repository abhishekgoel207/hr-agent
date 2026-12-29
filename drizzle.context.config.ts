import "./scripts/load-env";
import { defineConfig } from "drizzle-kit";
import { contextUrl } from "./lib/context/address";

// contextUrl() stops every command here if both addresses name the same database.
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/context/schema/index.ts",
  out: "./drizzle-context",
  dbCredentials: { url: contextUrl() },
});
