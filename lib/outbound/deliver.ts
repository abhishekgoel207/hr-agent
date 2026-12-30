import "server-only";
import { writeEmail } from "../composio/email-message";
import { isClearNo, plainReason, technicalNote } from "../composio/errors";
import { findSent, finishSending, getMessage, openSending, readHeader, type SentMessage } from "../composio/gmail";
import { gmail } from "../composio/google-services";
import { getSetting } from "../composio/settings";
import { getDb } from "../db";
import {
  claimOutbound,
  findOutbound,
  markOutboundSent,
  saveMessageIdHeader,
  setOutboundState,
  type OutboundEmail,
} from "../db/outbound-emails";
import { databaseCode } from "../postgres/errors";
import { readyToSend } from "./ready-to-send";
import { recordSent } from "./record-sent";

export type Delivery =
  | { state: "sent" }
  /** It surely didn't go out. */
  | { state: "failed"; reason: string }
  /** It may have gone out, but it isn't in the Sent folder. */
  | { state: "unclear"; reason: string; /** The Sent folder was checked, and it really isn't there. */ isMissing?: boolean }
  | { state: "busy"; reason: string };

const UNCLEAR = "Gmail gave no clear answer, and the email isn't in the HR mailbox's Sent folder.";
const LOOK_AGAIN_AFTER_MS = [2_000, 5_000];

/**
 * Sends one kept email, once. It is marked as being sent before Gmail is called,
 * so a second press or another tab can't send it too.
 */
export async function deliver(id: string): Promise<Delivery> {
  const email = await claimOutbound(id);
  if (!email) return describeUnclaimed(await findOutbound(id));

  const ready = await readyToSend(email);
  if (!ready.ok) return fail(id, ready.reason);

  const accountId = getSetting("COMPOSIO_GMAIL_ACCOUNT_ID");
  let address: string;
  try {
    address = await openSending(accountId, email.gmailThreadId);
  } catch (error) {
    // Nothing was handed to Gmail yet, so it surely wasn't sent.
    process.stderr.write(`Couldn't open a sending session. ${technicalNote(error)}\n`);
    return fail(id, plainReason(error, gmail));
  }
  const { recipient: to, subject, body: text, inReplyTo } = email;
  try {
    const sent = await finishSending(address, writeEmail({ to, subject, text, inReplyTo, marker: id, attachment: ready.attachment }));
    return await finish(email, sent);
  } catch (error) {
    process.stderr.write(`Couldn't finish sending an email. ${technicalNote(error)}\n`);
    if (isClearNo(error)) return fail(id, plainReason(error, gmail));
    return settle(email, LOOK_AGAIN_AFTER_MS);
  }
}

/** Finds out whether an email went out after all. Never sends anything. */
export async function settle(email: OutboundEmail, waits: number[] = []): Promise<Delivery> {
  try {
    const accountId = getSetting("COMPOSIO_GMAIL_ACCOUNT_ID");
    let found = await findSent(accountId, email.recipient, email.id);
    for (const wait of waits) {
      if (found) break;
      await new Promise((resolve) => setTimeout(resolve, wait));
      found = await findSent(accountId, email.recipient, email.id);
    }
    if (found) return await finish(email, found);
  } catch (error) {
    process.stderr.write(`Couldn't look in the Sent folder. ${technicalNote(error)}\n`);
    await setOutboundState(email.id, "unclear");
    return { state: "unclear", reason: "Gmail gave no clear answer, and the HR mailbox's Sent folder can't be checked right now." };
  }
  await setOutboundState(email.id, "unclear");
  return { state: "unclear", reason: UNCLEAR, isMissing: true };
}

/** Saves that it was sent. If the database fails here, the email is found again in the Sent folder later. */
async function finish(email: OutboundEmail, { id, threadId }: SentMessage): Promise<Delivery> {
  try {
    await getDb().transaction(async (tx) => {
      const isFirst = await markOutboundSent(tx, email.id, { gmailMessageId: id, gmailThreadId: threadId });
      if (isFirst) await recordSent(tx, email, { gmailMessageId: id, gmailThreadId: threadId });
    });
  } catch (error) {
    process.stderr.write(`Couldn't record a sent email (${databaseCode(error)}).\n`);
    return { state: "unclear", reason: "The email went out, but the app couldn't record it. Press “Send again”: it checks the Sent folder first and won't send it twice." };
  }
  await keepMessageId(email.id, id);
  return { state: "sent" };
}

/** Only needed to tell later which email a reply answers, so a failure here changes nothing. */
async function keepMessageId(id: string, gmailMessageId: string) {
  try {
    const message = await getMessage(getSetting("COMPOSIO_GMAIL_ACCOUNT_ID"), gmailMessageId, "metadata");
    const header = readHeader(message, "Message-ID");
    if (header) await saveMessageIdHeader(id, header);
  } catch (error) {
    process.stderr.write(`Couldn't read a sent email's ID. ${technicalNote(error)}\n`);
  }
}

async function fail(id: string, reason: string): Promise<Delivery> {
  await setOutboundState(id, "failed");
  return { state: "failed", reason };
}

function describeUnclaimed(email: OutboundEmail | undefined): Delivery {
  if (!email) return { state: "failed", reason: "This email no longer exists." };
  if (email.state === "sent") return { state: "sent" };
  if (email.state === "unclear") return { state: "unclear", reason: UNCLEAR };
  return { state: "busy", reason: "This email is being sent right now." };
}
