import { createComposio } from "./client";
import { GmailError } from "./errors";
import { getSetting } from "./settings";

const TIME_LIMIT_MS = 30_000;

type GmailRequest = {
  method: "GET" | "POST";
  /** The end of the Gmail address to call, such as "profile". */
  path: string;
  body?: object;
};

/** Asks Gmail which mailbox a connected account opens. */
export async function getMailboxAddress(accountId: string): Promise<string> {
  const profile = await callGmail(accountId, { method: "GET", path: "profile" });
  return readText(profile, "emailAddress");
}

/** Sends a finished message from a connected account. Returns Gmail's ID for it. */
export async function sendMessage(
  accountId: string,
  raw: string,
): Promise<string> {
  const message = await callGmail(accountId, {
    method: "POST",
    path: "messages/send",
    body: { raw },
  });
  return readText(message, "id");
}

/**
 * Calls Gmail through Composio, as one exact account. Composio passes a call on
 * once and never repeats it, so the same email can't go out twice.
 */
async function callGmail(
  accountId: string,
  { method, path, body }: GmailRequest,
): Promise<unknown> {
  const { status, data } = await withTimeLimit((signal) =>
    createComposio().tools.proxyExecute(
      {
        userId: getSetting("COMPOSIO_USER_ID"),
        connectedAccountId: accountId,
        endpoint: `https://gmail.googleapis.com/gmail/v1/users/me/${path}`,
        method,
        body,
      },
      { signal },
    ),
  );
  if (status !== 200) throw new GmailError(status);
  return data;
}

/** Stops the call after 30 seconds, and stops waiting even if a reply stalls halfway. */
function withTimeLimit<Reply>(
  call: (signal: AbortSignal) => Promise<Reply>,
): Promise<Reply> {
  const signal = AbortSignal.timeout(TIME_LIMIT_MS);
  const timeIsUp = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  });
  return Promise.race([call(signal), timeIsUp]);
}

function readText(reply: unknown, field: string): string {
  const value = (reply as Record<string, unknown> | null)?.[field];
  if (typeof value !== "string" || !value) {
    throw new Error(`Gmail's reply has no ${field}.`);
  }
  return value;
}
