import "server-only";
import { packEmail, type Email } from "./email-message";
import { isClearNo, plainReason, technicalNote } from "./errors";
import { sendMessage } from "./gmail";
import { gmail } from "./google-services";
import { getSetting } from "./settings";

export type SendResult =
  | { sent: true; messageId: string }
  | { sent: false; reason: string };

/** Sends one email from the HR mailbox. Tries once, for up to 30 seconds. */
export async function sendEmail(email: Email): Promise<SendResult> {
  const accountId = getSetting("COMPOSIO_GMAIL_ACCOUNT_ID");
  const message = packEmail(email);

  try {
    return { sent: true, messageId: await sendMessage(accountId, message) };
  } catch (error) {
    // Says what went wrong, but never includes the email or a key.
    process.stderr.write(`Couldn't send an email. ${technicalNote(error)}\n`);
    return { sent: false, reason: failureReason(error) };
  }
}

function failureReason(error: unknown): string {
  const reason = plainReason(error, gmail);
  if (isClearNo(error)) return reason;
  return `${reason} The email may still have been sent, so check the HR mailbox's Sent folder before trying again.`;
}
