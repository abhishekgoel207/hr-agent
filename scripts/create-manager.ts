import "./load-env";
import { getDb } from "../lib/db";
import { manager } from "../lib/db/schema";
import { requireSetting } from "../lib/settings";

/** No password can ever match this. Real sign-in replaces it later. */
const NO_PASSWORD = "!no-sign-in-yet";

/** Adds the one manager that approvals are recorded under. Running it again only updates the name. */
async function main() {
  const fullName = requireSetting("MANAGER_NAME");
  const email = requireSetting("MANAGER_EMAIL").toLowerCase();
  const values = { fullName, isActive: true };
  await getDb()
    .insert(manager)
    .values({ ...values, email, passwordHash: NO_PASSWORD })
    .onConflictDoUpdate({ target: manager.email, set: values });
  console.log("The manager is saved.");
}

main()
  .catch((error: unknown) => {
    const { cause } = (error ?? {}) as { cause?: { code?: string } };
    console.error(cause?.code ? `The database refused it (${cause.code}). Run npm run db:migrate first.` : String(error));
    process.exitCode = 1;
  })
  .finally(() => getDb().$client.end());
