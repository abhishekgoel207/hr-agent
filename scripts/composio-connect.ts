import "./load-env";
import { plainReason, technicalNote } from "../lib/composio/errors";
import { getMailboxAddress } from "../lib/composio/gmail";
import { gmail } from "../lib/composio/google-services";
import { missingSettings } from "../lib/composio/settings";
import { connectHrAccount } from "./connect-google";
import { stop } from "./stop";

/** Connects the HR mailbox to Composio, or confirms that it already is. */
async function main() {
  const missing = missingSettings([
    "COMPOSIO_API_KEY",
    "COMPOSIO_USER_ID",
    "HR_MAILBOX_EMAIL",
  ]);
  if (missing.length > 0) {
    return stop(`Add ${missing.join(", ")} to .env.local, then run this again.`);
  }

  const accountId = await connectHrAccount(gmail, getMailboxAddress);
  if (!accountId) return;
  console.log(`Save this line in .env.local:
  COMPOSIO_GMAIL_ACCOUNT_ID=${accountId}`);
}

main().catch((error) =>
  stop(`${plainReason(error, gmail)} (${technicalNote(error)})`),
);
