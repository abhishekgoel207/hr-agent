import "server-only";
import { hasAttachment, readNewText } from "../composio/email-text";
import { getMessage, readHeader, type GmailMessage } from "../composio/gmail";
import { getSetting } from "../composio/settings";
import { listSentTo } from "../db/outbound-emails";

export type Reply = {
  /** Only what the person wrote themselves. */
  text: string;
  hasAttachment: boolean;
  messageIdHeader: string | null;
  inReplyTo: string | null;
};

export function fetchMessage(gmailMessageId: string): Promise<GmailMessage> {
  return getMessage(getSetting("COMPOSIO_GMAIL_ACCOUNT_ID"), gmailMessageId, "full");
}

/** Reads a reply without the older emails copied below it. Our own letter email holds the words "I accept". */
export async function readReply(message: GmailMessage, employeeId: string): Promise<Reply> {
  const sent = await listSentTo(employeeId);
  return {
    text: readNewText(message.payload, sent.map(({ body }) => body)),
    hasAttachment: hasAttachment(message.payload),
    messageIdHeader: readHeader(message, "Message-ID"),
    inReplyTo: readHeader(message, "In-Reply-To"),
  };
}
