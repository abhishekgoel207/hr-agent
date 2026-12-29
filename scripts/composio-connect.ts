import "./load-env";
import {
  isClearNo,
  isTooManyRequests,
  plainReason,
  technicalNote,
} from "../lib/composio/errors";
import { getMailboxAddress } from "../lib/composio/gmail";
import {
  listGmailAccounts,
  startGmailConnection,
  turnOffAccount,
  waitForApproval,
} from "../lib/composio/gmail-connection";
import { getGmailSetup } from "../lib/composio/gmail-setup";
import { getSetting, missingSettings } from "../lib/composio/settings";

type Mailbox = { accountId: string; address: string };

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

  const connected = await findConnectedMailboxes();
  const hrMailbox = connected.find(isHrMailbox);
  if (hrMailbox) {
    console.log(`${hrMailbox.address} is already connected. Nothing changed.`);
    return showAccountId(hrMailbox);
  }
  if (connected.length > 0) return rejectMailbox(connected[0]);

  const added = await connectNewMailbox();
  if (!added) {
    return stop(
      "The link wasn't approved within 5 minutes, or access was refused. Run this again for a new link.",
    );
  }
  if (!isHrMailbox(added)) return rejectMailbox(added);
  console.log(`\nConnected ${added.address}.`);
  showAccountId(added);
}

/** The mailboxes that Gmail still lets the app open. */
async function findConnectedMailboxes(): Promise<Mailbox[]> {
  const accountIds = await listGmailAccounts();
  const mailboxes = await Promise.all(accountIds.map(openMailbox));
  return mailboxes.filter((mailbox) => mailbox !== null);
}

/** Null when the connection no longer works, for example because access was removed. */
async function openMailbox(accountId: string): Promise<Mailbox | null> {
  try {
    return { accountId, address: await getMailboxAddress(accountId) };
  } catch (error) {
    if (isClearNo(error) && !isTooManyRequests(error)) return null;
    throw error;
  }
}

/** Null when nobody approved the link. */
async function connectNewMailbox(): Promise<Mailbox | null> {
  const setup = await getGmailSetup();
  const request = await startGmailConnection(setup.id);
  showLink(setup.permissions, request.redirectUrl);

  if (!(await waitForApproval(request))) return null;
  return { accountId: request.id, address: await getMailboxAddress(request.id) };
}

function isHrMailbox({ address }: Mailbox): boolean {
  return address.toLowerCase() === getSetting("HR_MAILBOX_EMAIL").toLowerCase();
}

function showLink(permissions: string[], link?: string | null) {
  console.log(`Composio will ask Google for this access:
${permissions.map((permission) => `  ${permission}`).join("\n")}

https://mail.google.com/ means full access to the mailbox: read, send and delete.
Composio's Google app has nothing narrower for Gmail.

Open this link and sign in to Google as ${getSetting("HR_MAILBOX_EMAIL")}:
  ${link}

If Google asks how long to allow access, choose ongoing access.
Waiting up to 5 minutes for you to approve…`);
}

function showAccountId({ accountId }: Mailbox) {
  console.log(`Save this line in .env.local:
  COMPOSIO_GMAIL_ACCOUNT_ID=${accountId}`);
}

/** Turns the connection off, so the wrong mailbox can't be used by mistake. */
async function rejectMailbox({ accountId, address }: Mailbox) {
  await turnOffAccount(accountId);
  stop(`
The connected mailbox is ${address}, but HR_MAILBOX_EMAIL is ${getSetting("HR_MAILBOX_EMAIL")}.
That connection is now turned off, so nothing can use it.

If you signed in to the wrong mailbox, run this again and choose the right one.
If ${address} is the right one, correct HR_MAILBOX_EMAIL, then run this again.
To take its access away completely, delete that connection in Composio's dashboard, with "Also revoke" selected.`);
}

function stop(message: string) {
  console.error(message);
  process.exitCode = 1;
}

main().catch((error) =>
  stop(`${plainReason(error)} (${technicalNote(error)})`),
);
