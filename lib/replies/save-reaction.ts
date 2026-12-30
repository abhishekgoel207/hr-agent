import "server-only";
import type { QuestionDetails } from "../approvals/action-details";
import { getDb } from "../db";
import { listOpenActionsFor, openAction } from "../db/actions";
import { lockEmployee, readEmployee, type Transaction } from "../db/employee-record";
import { findSentLetter } from "../db/letters";
import { countAutomatic } from "../db/outbound-emails";
import { addReplyEvent } from "../db/reply-events";
import { keepAlert } from "../outbound/alert-manager";
import { sendAndReport } from "../outbound/send-and-report";
import { keepReply } from "./keep-reply";
import { MAX_AUTOMATIC_A_DAY } from "./limits";
import type { Reaction, ReplyContext } from "./reply-context";
import { writeEmailBody } from "./wording";

const DECIDING_LASTS_MS = 5 * 60_000;

/**
 * Saves everything a reply leads to in one step, then sends the emails. If it
 * was saved before, nothing happens, so a repeated try can't send twice.
 */
export async function saveReaction(context: ReplyContext, reaction: Reaction, summary: string): Promise<void> {
  const automatic = await countAutomatic(context.person.id);
  const emails = await getDb().transaction(async (tx) => {
    await lockEmployee(tx, context.person.id);
    await stopIfChanged(tx, context);
    return save(tx, context, reaction, summary, automatic >= MAX_AUTOMATIC_A_DAY);
  });
  // One after the other, so that they arrive in order.
  for (const id of emails) await sendAndReport(id);
}

/** The reply was read against this record and this letter. If they changed since, it is read again. */
async function stopIfChanged(tx: Transaction, { person, letter }: ReplyContext) {
  const [now, sent, open] = [await readEmployee(person.id, tx), await findSentLetter(person.id, tx), await listOpenActionsFor(person.id, tx)];
  const isDeciding = open.some(
    ({ actionType, actionClaimedAt }) =>
      ["approve_change", "late_acceptance"].includes(actionType) && actionClaimedAt !== null && Date.now() - actionClaimedAt.getTime() < DECIDING_LASTS_MS,
  );
  if (isDeciding || JSON.stringify(now) !== JSON.stringify(person) || sent?.id !== letter.id || sent.status !== letter.status) {
    throw new Error("The record changed while a reply was handled.");
  }
}

async function save(tx: Transaction, context: ReplyContext, reaction: Reaction, summary: string, isLimitReached: boolean): Promise<string[]> {
  const { person, letter, inbound, replyTo } = context;
  const { paragraphs, questions, reasons, asksForChange, pendingRequests } = reaction;
  const isNew = await addReplyEvent(tx, {
    ...{ employeeId: person.id, letterId: letter.id, gmailMessageId: inbound.gmailMessageId, summary },
    decision: [...reasons, ...questions.map(({ why }) => why)].join(" ") || "Nothing to answer.",
    details: { threadId: replyTo.threadId, asksForChange, pendingRequests },
  });
  if (!isNew) return [];

  const emails: string[] = [];
  for (const step of reaction.saves) emails.push(...((await step(tx)) ?? []));
  for (const question of questions) await openQuestion(tx, context, question);

  if (paragraphs.length > 0) {
    const body = writeEmailBody(person.firstName, paragraphs);
    if (isLimitReached) {
      const why = `The agent already sent this person ${MAX_AUTOMATIC_A_DAY} emails today, so you decide whether this answer goes out.`;
      await openQuestion(tx, context, { words: context.text.slice(0, 600), why }, body);
      questions.push({ words: "", why });
    } else {
      const reason = reasons.join(" ");
      emails.unshift(await keepReply(tx, { person, letter, replyTo, body, reason, policies: reaction.policies, purpose: "automatic_reply", key: `reply:${inbound.gmailMessageId}` }));
    }
  }
  const alert = await keepNews(tx, context, reaction);
  return alert ? [...emails, alert] : emails;
}

async function openQuestion(tx: Transaction, { person, letter, replyTo }: ReplyContext, { words, why }: { words: string; why: string }, body?: string) {
  await openAction(tx, {
    ...{ employeeId: person.id, letterId: letter.id, actionType: "answer_question", summary: "A question for you" },
    actionDetails: { replyTo, words, why, ...(body && { draft: { id: crypto.randomUUID(), body } }) } satisfies QuestionDetails,
  });
}

async function keepNews(tx: Transaction, { person, letter, inbound }: ReplyContext, { alerts, questions }: Reaction): Promise<string | null> {
  const { name } = letter.terms.fromRecord;
  const lines = [...alerts, ...(questions.length > 0 ? [`${name} wrote something that needs you. See “Waiting for you”.`] : [])];
  if (lines.length === 0) return null;
  return keepAlert({ employeeId: person.id, key: `reply:${inbound.gmailMessageId}`, subject: `News about ${name}`, lines }, tx);
}
