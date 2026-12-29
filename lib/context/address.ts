import { connectionUrl, databaseName } from "../postgres/address";

/** The context database's address. Stops if it would lead to the records database. */
export function contextUrl(): string {
  if (databaseName("CONTEXT_DATABASE_URL") === databaseName("DATABASE_URL")) {
    throw new Error(
      "CONTEXT_DATABASE_URL and DATABASE_URL name the same database. They must be two different ones. Nothing was changed.",
    );
  }
  return connectionUrl("CONTEXT_DATABASE_URL");
}
