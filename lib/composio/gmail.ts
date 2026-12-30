import { MARKER_HEADER } from "./email-message";
import { GoogleError } from "./errors";
import { callGoogle, type GoogleRequest } from "./google-call";
import { gmail } from "./google-services";
import { readText } from "./read-text";
import { withTimeLimit } from "./time-limit";

const GMAIL_URL = "https://gmail.googleapis.com";
const MAILBOX_URL = `${GMAIL_URL}/gmail/v1/users/me`;
const UPLOAD_URL = `${GMAIL_URL}/upload/gmail/v1/users/me/messages/send`;

export type SentMessage = { id: string; threadId: string };

export type GmailMessage = SentMessage & {
  labelIds?: string[];
  internalDate: string;
  payload: MessagePart;
};

export type MessagePart = {
  mimeType: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string; size?: number };
  parts?: MessagePart[];
};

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

/**
 * Opens a sending session. Nothing is sent yet. Composio only sees the
 * conversation's ID, because the email itself goes straight to Google.
 */
export async function openSending(accountId: string, threadId: string | null): Promise<string> {
  const { headers } = await withTimeLimit((signal) =>
    callGoogle(
      gmail,
      accountId,
      {
        method: "POST",
        url: UPLOAD_URL,
        query: { uploadType: "resumable" },
        headers: { "X-Upload-Content-Type": "message/rfc822" },
        body: threadId ? { threadId } : {},
      },
      signal,
    ),
  );
  const address = readText(headers, "location");
  if (!address.startsWith(`${UPLOAD_URL}?`)) throw new Error("The sending address doesn't lead to Gmail.");
  return address;
}

/** Sends the email. From here on it may have gone out, whatever happens. */
export async function finishSending(address: string, email: string): Promise<SentMessage> {
  return withTimeLimit(async (signal) => {
    const response = await fetch(address, {
      method: "PUT",
      headers: { "Content-Type": "message/rfc822" },
      body: email,
      redirect: "error",
      signal,
    });
    const message: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new GoogleError(gmail.name, response.status, message);
    return { id: readText(message, "id"), threadId: readText(message, "threadId") };
  });
}

/** Looks in the Sent folder for the one email that carries this marker. */
export async function findSent(accountId: string, to: string, marker: string): Promise<SentMessage | null> {
  const ids = await listMessages(accountId, `in:sent to:${to} newer_than:7d`);
  for (const id of ids) {
    const message = await getMessage(accountId, id, "metadata");
    if (readHeader(message, MARKER_HEADER) === marker) return { id: message.id, threadId: message.threadId };
  }
  return null;
}

/** The IDs of up to 50 messages that match a Gmail search, newest first. */
export async function listMessages(accountId: string, search: string): Promise<string[]> {
  const list = (await callGmail(accountId, {
    method: "GET",
    url: `${MAILBOX_URL}/messages`,
    query: { q: search, maxResults: "50" },
  })) as { messages?: { id: string }[] } | null;
  return list?.messages?.map(({ id }) => id) ?? [];
}

export async function getMessage(
  accountId: string,
  id: string,
  format: "metadata" | "full",
): Promise<GmailMessage> {
  const message = await callGmail(accountId, {
    method: "GET",
    url: `${MAILBOX_URL}/messages/${encodeURIComponent(id)}`,
    query: { format },
  });
  return message as GmailMessage;
}

/** The first header with this name. Mail servers add theirs at the top, so the first one is Gmail's own. */
export function readHeader({ payload }: GmailMessage, name: string): string | null {
  return payload.headers?.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value ?? null;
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
