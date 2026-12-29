import { callGoogle, type GoogleRequest } from "./google-call";
import { gmail } from "./google-services";
import { readText } from "./read-text";
import { withTimeLimit } from "./time-limit";

const MAILBOX_URL = "https://gmail.googleapis.com/gmail/v1/users/me";

/** Asks Gmail which mailbox a connected account opens. */
export async function getMailboxAddress(accountId: string): Promise<string> {
  const profile = await callGmail(accountId, {
    method: "GET",
    url: `${MAILBOX_URL}/profile`,
  });
  return readText(profile, "emailAddress");
}

/** Sends a finished message from a connected account. Returns Gmail's ID for it. */
export async function sendMessage(
  accountId: string,
  raw: string,
): Promise<string> {
  const message = await callGmail(accountId, {
    method: "POST",
    url: `${MAILBOX_URL}/messages/send`,
    body: { raw },
  });
  return readText(message, "id");
}

/** Calls Gmail once, for up to 30 seconds. */
async function callGmail(
  accountId: string,
  request: GoogleRequest,
): Promise<unknown> {
  const { data } = await withTimeLimit((signal) =>
    callGoogle(gmail, accountId, request, signal),
  );
  return data;
}
