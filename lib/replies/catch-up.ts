import "server-only";
import { addressIn } from "../composio/sender-check";
import { getMessage, listMessages, readHeader } from "../composio/gmail";
import { getSetting } from "../composio/settings";
import { listCandidateAddresses, listKnownIds, saveInbound } from "../db/inbound-emails";

/** Asks Gmail for replies that we weren't told about, such as while the app was asleep. Returns how many are new. */
export async function catchUp(): Promise<number> {
  const addresses = await listCandidateAddresses();
  if (addresses.length === 0) return 0;
  const accountId = getSetting("COMPOSIO_GMAIL_ACCOUNT_ID");
  const senders = [...addresses, "mailer-daemon"].map((address) => `from:${address}`).join(" ");
  const ids = await listMessages(accountId, `newer_than:14d -in:sent -in:drafts {${senders}}`);
  const known = await listKnownIds(ids);
  const missed = ids.filter((id) => !known.has(id));
  for (const id of missed) {
    const message = await getMessage(accountId, id, "metadata");
    await saveInbound({
      ...{ gmailMessageId: message.id, gmailThreadId: message.threadId },
      sender: addressIn(readHeader(message, "From") ?? "unknown"),
      sentAt: new Date(Number(message.internalDate)),
    });
  }
  return missed.length;
}
