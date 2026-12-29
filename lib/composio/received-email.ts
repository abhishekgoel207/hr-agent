import "server-only";
import type { VerifyWebhookResult } from "@composio/core";
import { NEW_EMAIL_TRIGGER } from "./gmail-trigger";
import { readText } from "./read-text";
import { getSetting } from "./settings";

/** What we keep about an email. The event also holds the body, which is left behind here. */
type ReceivedEmail = {
  gmailMessageId: string;
  gmailThreadId: string;
  sender: string;
  subject: string;
  sentAt: Date;
};

/** The new email that an event is about, or null if the event is about anything else. */
export function readReceivedEmail(
  event: VerifyWebhookResult,
): ReceivedEmail | null {
  if (!isFromOurTrigger(event)) return null;

  const message = event.payload.payload ?? {};
  const sender = readText(message, "sender");
  if (isSentByHrMailbox(sender, message.label_ids)) return null;

  return {
    gmailMessageId: readText(message, "id"),
    gmailThreadId: readText(message, "thread_id"),
    sender,
    // An email can have no subject.
    subject: String(message.subject ?? ""),
    sentAt: readTime(readText(message, "message_timestamp")),
  };
}

function isFromOurTrigger({ payload, rawPayload }: VerifyWebhookResult) {
  return (
    "type" in rawPayload &&
    rawPayload.type === "composio.trigger.message" &&
    payload.triggerSlug === NEW_EMAIL_TRIGGER &&
    payload.id === getSetting("COMPOSIO_TRIGGER_ID") &&
    payload.userId === getSetting("COMPOSIO_USER_ID") &&
    payload.metadata.connectedAccount.id ===
      getSetting("COMPOSIO_GMAIL_ACCOUNT_ID")
  );
}

/** Gmail labels what a mailbox sends as SENT, also when it uses another of its addresses. */
function isSentByHrMailbox(sender: string, labels: unknown): boolean {
  if (Array.isArray(labels) && labels.includes("SENT")) return true;
  return addressIn(sender) === getSetting("HR_MAILBOX_EMAIL").toLowerCase();
}

/** The address in a sender such as "Asha Rao <asha@example.com>". */
function addressIn(sender: string): string {
  const [, address = sender] = /<([^<>]+)>\s*$/.exec(sender) ?? [];
  return address.trim().toLowerCase();
}

function readTime(text: string): Date {
  const time = new Date(text);
  if (Number.isNaN(time.getTime())) {
    throw new Error("The email's sent time can't be read.");
  }
  return time;
}
