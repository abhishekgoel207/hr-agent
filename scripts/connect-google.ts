import { isClearNo, isTooManyRequests } from "../lib/composio/errors";
import {
  listAccounts,
  startConnection,
  turnOffAccount,
  waitForApproval,
} from "../lib/composio/google-connection";
import type { GoogleService } from "../lib/composio/google-services";
import { getGoogleSetup } from "../lib/composio/google-setup";
import { getSetting } from "../lib/composio/settings";
import { stop } from "./stop";

/** A connection in Composio, and the Google address that it opens. */
type Account = { id: string; address: string };

/** Asks a service which Google address a connection opens. */
type FindAddress = (accountId: string) => Promise<string>;

/**
 * Connects the HR account to a Google service, or confirms that it already is.
 * Returns the connection's ID, or null after saying why there is none.
 */
export async function connectHrAccount(
  service: GoogleService,
  findAddress: FindAddress,
): Promise<string | null> {
  const connected = await findConnectedAccounts(service, findAddress);
  const existing = connected.find(isHrAccount);
  if (existing) {
    console.log(`${existing.address} is already connected to ${service.name}.`);
    return existing.id;
  }
  if (connected.length > 0) return rejectAccount(connected[0]);

  const added = await connectNewAccount(service, findAddress);
  if (!added) {
    stop(
      "The link wasn't approved within 5 minutes, or access was refused. Run this again for a new link.",
    );
    return null;
  }
  if (!isHrAccount(added)) return rejectAccount(added);
  console.log(`\nConnected ${added.address} to ${service.name}.`);
  return added.id;
}

/** The accounts that Google still lets the app open. */
async function findConnectedAccounts(
  service: GoogleService,
  findAddress: FindAddress,
): Promise<Account[]> {
  const ids = await listAccounts(service);
  const accounts = await Promise.all(
    ids.map((id) => openAccount(id, findAddress)),
  );
  return accounts.filter((account) => account !== null);
}

/** Null when the connection no longer works, for example because access was removed. */
async function openAccount(
  id: string,
  findAddress: FindAddress,
): Promise<Account | null> {
  try {
    return { id, address: await findAddress(id) };
  } catch (error) {
    if (isClearNo(error) && !isTooManyRequests(error)) return null;
    throw error;
  }
}

/** Null when nobody approved the link. */
async function connectNewAccount(
  service: GoogleService,
  findAddress: FindAddress,
): Promise<Account | null> {
  const setup = await getGoogleSetup(service);
  const request = await startConnection(service, setup.id);
  showLink(service, setup.permissions, request.redirectUrl);

  if (!(await waitForApproval(request))) return null;
  return { id: request.id, address: await findAddress(request.id) };
}

function isHrAccount({ address }: Account): boolean {
  return address.toLowerCase() === getSetting("HR_MAILBOX_EMAIL").toLowerCase();
}

function showLink(
  { permissionMeaning }: GoogleService,
  permissions: string[],
  link?: string | null,
) {
  console.log(`Composio will ask Google for this access:
${permissions.map((permission) => `  ${permission}`).join("\n")}

${permissionMeaning}

Open this link and sign in to Google as ${getSetting("HR_MAILBOX_EMAIL")}:
  ${link}

If Google asks how long to allow access, choose ongoing access.
Waiting up to 5 minutes for you to approve…`);
}

/** Turns the connection off, so the wrong account can't be used by mistake. */
async function rejectAccount({ id, address }: Account): Promise<null> {
  await turnOffAccount(id);
  stop(`
The connected account is ${address}, but HR_MAILBOX_EMAIL is ${getSetting("HR_MAILBOX_EMAIL")}.
That connection is now turned off, so nothing can use it.

If you signed in to the wrong account, run this again and choose the right one.
If ${address} is the right one, correct HR_MAILBOX_EMAIL, then run this again.
To take its access away completely, delete that connection in Composio's dashboard, with "Also revoke" selected.`);
  return null;
}
