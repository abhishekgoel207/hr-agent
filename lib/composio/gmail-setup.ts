import { createComposio } from "./client";

/**
 * Lets the app read, send and delete everything in one mailbox. Composio's own
 * Google app has nothing narrower for Gmail.
 */
const FULL_MAILBOX_ACCESS = "https://mail.google.com/";

const SETUP_NAME = "HR Agent Gmail";

/** A saved setting in Composio that says which permissions to ask Google for. */
export type GmailSetup = { id: string; permissions: string[] };

/** Finds this app's own Gmail setup, or makes it the first time. */
export async function getGmailSetup(): Promise<GmailSetup> {
  const { authConfigs } = createComposio();
  const { items } = await authConfigs.list({ toolkit: "gmail" });
  const existing = items.find(
    ({ name, credentials }) =>
      name === SETUP_NAME && onlyAsksForMail(readPermissions(credentials)),
  );
  const { id } = existing ?? (await createGmailSetup());

  // Read back from Composio, so this is what Google will really be asked for.
  const saved = await authConfigs.get(id);
  return { id, permissions: readPermissions(saved.credentials) };
}

function createGmailSetup() {
  return createComposio().authConfigs.create("gmail", {
    type: "use_composio_managed_auth",
    name: SETUP_NAME,
    // Without this, Composio also asks for contacts, birthdays, phone numbers and more.
    credentials: { scopes: [FULL_MAILBOX_ACCESS] },
  });
}

function onlyAsksForMail(permissions: string[]): boolean {
  return permissions.join() === FULL_MAILBOX_ACCESS;
}

function readPermissions(credentials?: Record<string, unknown>): string[] {
  const permissions = credentials?.scopes;
  return Array.isArray(permissions) ? permissions.map(String) : [];
}
