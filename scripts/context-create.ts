import "./load-env";
import { Client } from "pg";
import {
  addressForDatabase,
  connectionUrl,
  databaseName,
} from "../lib/postgres/address";
import { saveSettings } from "./save-settings";
import { stop } from "./stop";

const CONTEXT_DATABASE = "hr_context";

/** Creates the context database on the records server, then saves its address. */
async function main() {
  if (databaseName("DATABASE_URL") === CONTEXT_DATABASE) {
    return stop(
      `DATABASE_URL already leads to ${CONTEXT_DATABASE}. It must lead to the records database. Nothing was changed.`,
    );
  }

  const isNew = await createIfMissing();
  saveSettings({
    CONTEXT_DATABASE_URL: addressForDatabase("DATABASE_URL", CONTEXT_DATABASE),
  });
  console.log(
    isNew
      ? `Created the database ${CONTEXT_DATABASE}.`
      : `The database ${CONTEXT_DATABASE} is already there. Nothing was created.`,
  );
  console.log("Saved its address in .env.local as CONTEXT_DATABASE_URL.");
}

/** True when it had to create the database. */
async function createIfMissing(): Promise<boolean> {
  const client = new Client({
    connectionString: connectionUrl("DATABASE_URL"),
    connectionTimeoutMillis: 15_000,
  });
  try {
    await client.connect();
    const found = await client.query(
      "select 1 from pg_database where datname = $1",
      [CONTEXT_DATABASE],
    );
    if (found.rows.length > 0) return false;

    await client.query(`create database "${CONTEXT_DATABASE}"`);
    return true;
  } finally {
    await client.end();
  }
}

/** Never repeats the address. It contains the password. */
function explain(error: unknown): string {
  const { code, message } = error as { code?: string; message?: string };
  if (code === "42501") {
    return `Render doesn't let this user create a database. ${CONTEXT_DATABASE} was not created, and .env.local was not changed.`;
  }
  return code
    ? `Couldn't create ${CONTEXT_DATABASE} (${code}). .env.local was not changed.`
    : (message ?? "Something went wrong.");
}

main().catch((error) => stop(explain(error)));
