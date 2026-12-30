import "server-only";
import { addressIn, isSenderGenuine, readAutomaticKind } from "../composio/sender-check";
import { readHeader, type GmailMessage } from "../composio/gmail";
import { getSetting } from "../composio/settings";
import { readEmployee } from "../db/employee-record";
import { findCandidateByAddress, findCandidateByThread, setInboundPerson, type InboundEmail } from "../db/inbound-emails";
import { findSentLetter } from "../db/letters";
import { listSentTo } from "../db/outbound-emails";
import { isReplyHandled } from "../db/reply-events";
import { letterDate, TIME_ZONE } from "../today";
import { findOpenChange } from "../changes/open-change";
import { MAX_REPLY_TEXT } from "./limits";
import { react } from "./react";
import { fetchMessage, readReply, type Reply } from "./read-reply";
import { emptyReaction, type Reaction, type ReplyContext } from "./reply-context";
import { reportProblem } from "./report-problem";
import { saveReaction } from "./save-reaction";
import { understandReply } from "./understand-reply";

/** Handles one email. Returns why nothing was done with it, or null when it was a reply. */
export async function handleReply(inbound: InboundEmail): Promise<string | null> {
  const message = await fetchMessage(inbound.gmailMessageId);
  const from = addressIn(readHeader(message, "From") ?? "");
  if (message.labelIds?.includes("SENT") || from === getSetting("HR_MAILBOX_EMAIL").toLowerCase()) return "our own email";

  const automatic = readAutomaticKind(message);
  if (automatic === "bounce") return handleBounce(inbound);
  if (automatic) return automatic;

  const employeeId = await findCandidateByAddress(from);
  if (!employeeId) return handleStranger(inbound);
  await setInboundPerson(inbound.id, employeeId);
  if (await isReplyHandled(inbound.gmailMessageId)) return null;
  if (!isSenderGenuine(message)) {
    await reportProblem(employeeId, inbound.id, "An email may not really be from the candidate", "Gmail couldn't confirm that the sender's address is genuine. The agent did nothing with it. Open the conversation and check it yourself.");
    return "sender not confirmed";
  }
  await answer(inbound, message, employeeId);
  return null;
}

async function answer(inbound: InboundEmail, message: GmailMessage, employeeId: string) {
  const [person, letter, reply, sent] = await Promise.all([
    readEmployee(employeeId),
    findSentLetter(employeeId),
    readReply(message, employeeId),
    listSentTo(employeeId),
  ]);
  if (!person || !letter) throw new Error("The letter this answers can't be found.");
  const replyTo = { inboundId: inbound.id, threadId: message.threadId, messageIdHeader: reply.messageIdHeader };
  const answered = sent.find(({ messageIdHeader }) => messageIdHeader !== null && messageIdHeader === reply.inReplyTo);
  const lastEmail = sent.find(({ sentAt }) => sentAt !== null && sentAt < inbound.sentAt);
  const basics = {
    ...{ inbound, person, letter, replyTo, text: reply.text },
    answersOlderVersion: Boolean(answered?.sentAt && letter.sentAt && answered.sentAt < letter.sentAt),
    answersQuestion: lastEmail?.purpose !== "letter" && Boolean(lastEmail?.body.includes("?")),
  };
  const unread = whyNotRead(reply);
  if (unread) return saveReaction({ ...basics, items: [] }, leaveToManager(unread), unread);

  const understood = await understandReply({
    text: reply.text,
    terms: letter.terms.fromRecord,
    sentOn: letterDate(new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(inbound.sentAt)),
    lastEmail: lastEmail?.body ?? null,
    openRequests: (await findOpenChange(employeeId))?.requests.map(({ what, requested }) => `${what}: ${requested}`) ?? [],
  });
  if (!understood.ok) throw new Error("The reply couldn't be understood.");
  const context: ReplyContext = { ...basics, items: understood.data.items };
  const reaction = await react(context);
  if (reply.hasAttachment) {
    reaction.questions.push({ words: "(an attachment)", why: "The email has an attachment. The agent doesn't open attachments, so please look at it in the HR mailbox." });
  }
  await saveReaction(context, reaction, understood.data.summary);
}

function whyNotRead({ text, hasAttachment }: Reply): string | null {
  if (text.length > MAX_REPLY_TEXT) return "The email is too long for the agent.";
  if (text.trim()) return null;
  return hasAttachment ? "The email has only an attachment, and the agent doesn't open those." : "The email has no new text that the agent can read.";
}

function leaveToManager(why: string): Reaction {
  return { ...emptyReaction(), questions: [{ words: "(not read)", why }] };
}

async function handleBounce({ id, gmailThreadId }: InboundEmail): Promise<string> {
  const employeeId = await findCandidateByThread(gmailThreadId);
  if (employeeId) {
    await setInboundPerson(id, employeeId);
    await reportProblem(employeeId, id, "An email to the candidate came back", "Their mail server didn't accept it. Check the address, then look at the conversation in the HR mailbox.");
  }
  return "undelivered email";
}

/** Someone else wrote in a candidate's conversation, or someone we don't know wrote to the mailbox. */
async function handleStranger({ id, gmailThreadId }: InboundEmail): Promise<string> {
  const employeeId = await findCandidateByThread(gmailThreadId);
  if (!employeeId) return "unknown sender";
  await setInboundPerson(id, employeeId);
  await reportProblem(employeeId, id, "Someone answered from an address that isn't on record", "The agent did nothing with this email, because it only answers the address on the person's record.");
  return "address not on record";
}

