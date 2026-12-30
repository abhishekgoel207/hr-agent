import "server-only";
import { acceptByDate } from "../business-days";
import { closeOpenChange, findOpenChange } from "../changes/open-change";
import { reactToChanges } from "../changes/react-to-changes";
import { openAction, setStatus } from "../db/actions";
import { findPendingRequests } from "../db/reply-events";
import { addAgentEvent } from "../db/save-employee";
import type { LateYesDetails } from "../approvals/action-details";
import { letterDate, TIME_ZONE } from "../today";
import { keepAcceptance, saveAcceptance } from "./accept";
import { answerFromPolicy } from "./answer-from-policy";
import { checkReplyText } from "./check-email";
import { emptyReaction, say, type Reaction, type ReplyContext } from "./reply-context";
import { isPlainYes, type ReplyItem } from "./understand-reply";
import { wording } from "./wording";

/** While a person has one of these, the letter can still be accepted, declined or changed. */
const OPEN_STATUSES = ["offered", "pending_approval", "change_requested"];
const NO = /\b(no|not|declin\w*|withdraw\w*|can'?t|cannot|unable|won'?t|pass|reject\w*|regret\w*|unfortunately|instead|another)\b/i;

/** Decides what a sorted reply leads to. The LLM only sorted it: every rule here is code. */
export async function react(context: ReplyContext): Promise<Reaction> {
  const { items, person } = context;
  const reaction = emptyReaction();
  const orders = pick(items, "gives_orders");
  if (orders.length > 0) {
    // Someone who tries this gets no answer at all from the agent.
    ask(reaction, orders, "The email tries to give the agent orders, or says that someone already agreed. The agent did nothing.");
    return reaction;
  }

  const isOpen = OPEN_STATUSES.includes(person.status);
  const changes = items.filter(({ kind }) => kind === "asks_for_change" || kind === "accepts_with_condition");
  const [yes, no] = [pick(items, "accepts"), pick(items, "declines")];
  if (changes.length > 0 && isOpen) await reactToChanges(context, changes, reaction);
  else if (changes.length > 0) ask(reaction, changes, `They ask for a change, but their status is "${person.status}".`, wording.checking);
  else if (yes.length > 0 && no.length > 0) ask(reaction, [...yes, ...no], "The email says both yes and no.", wording.checking);
  else if (yes.length > 0 && person.status !== "accepted") await reactToYes(context, yes[0], isOpen, reaction);
  else if (no.length > 0) reactToNo(context, no[0], isOpen, reaction);
  else if (pick(items, "withdraws_request").length > 0) await reactToWithdrawal(context, reaction);

  if (yes.length === 0 && no.length === 0) reactToTime(context, reaction);
  await reactToQuestions(context, reaction);
  ask(reaction, pick(items, "sensitive_or_other"), "This needs an answer from you.", wording.checking);
  reactToUnclear(context, reaction);
  if (!reaction.asksForChange && yes.length === 0 && no.length === 0 && pick(items, "withdraws_request").length === 0) {
    // Still open, so it isn't forgotten because of an email about something else.
    reaction.pendingRequests = await findPendingRequests(person.id);
  }
  return reaction;
}

async function reactToYes(context: ReplyContext, { words }: ReplyItem, isOpen: boolean, reaction: Reaction) {
  const { inbound, letter, person, text, items, replyTo } = context;
  if (!isOpen) return ask(reaction, pick(items, "accepts"), `They accept, but their status is "${person.status}".`, wording.checking);
  if (inbound.sentAt < (letter.sentAt ?? inbound.sentAt) || context.answersOlderVersion) {
    return say(reaction, wording.confirmLatest, "The yes may be about an earlier version.");
  }
  const change = await findOpenChange(person.id);
  const takesItBack = pick(items, "withdraws_request").length > 0 || /\bas it is\b|\bwithout (the|that|this|any) change/i.test(text);
  if (change && !takesItBack) return say(reaction, wording.confirmWithout, "A change they asked for is still open.");
  if (!isPlainYes(words, text) || (context.answersQuestion && !/\b(accept|join|agree)/i.test(words))) return say(reaction, wording.sayAccept, "The yes wasn't clear enough to count.");

  const { name, startDate } = letter.terms.fromRecord;
  if (change) reaction.saves.push((tx) => closeOpenChange(tx, person.id, "replaced"));
  if (isLate(context)) {
    if (change) reaction.saves.push((tx) => setStatus(tx, person.id, "offered"));
    say(reaction, wording.lateYes, "The yes came after the accept-by date.");
    reaction.alerts.push(`${name} accepted the letter after the accept-by date. You decide whether it still counts.`);
    reaction.saves.push(async (tx) => {
      await openAction(tx, {
        ...{ employeeId: person.id, letterId: letter.id, actionType: "late_acceptance" },
        summary: `${name} accepted after the accept-by date`,
        actionDetails: { replyTo, words } satisfies LateYesDetails,
      });
    });
    return;
  }
  await keepAcceptance(inbound, letter, text);
  reaction.saves.push((tx) => saveAcceptance(tx, letter, `They wrote: “${words}”`));
  say(reaction, startDate ? wording.accepted(startDate) : wording.acceptedPlain, "They accepted.");
  reaction.alerts.push(`${name} accepted the joining letter, version ${letter.versionNo}.${change ? " They took back the change they had asked for." : ""}`);
}

/** Both days are counted where the manager works. */
function isLate({ inbound, letter, person }: ReplyContext): boolean {
  if (!person.startDate || !letter.terms.fromRecord.acceptBy) return false;
  const sentOn = new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(inbound.sentAt);
  return sentOn > acceptByDate(person.startDate);
}

function reactToNo({ person, letter }: ReplyContext, item: ReplyItem, isOpen: boolean, reaction: Reaction) {
  const { name } = letter.terms.fromRecord;
  if (person.status === "declined") return;
  if (!isOpen || !NO.test(item.words)) {
    return ask(reaction, [item], "They seem to say no, but the agent isn't sure or their status doesn't fit.", wording.checking);
  }
  reaction.saves.push(async (tx) => {
    await closeOpenChange(tx, person.id, "replaced");
    await setStatus(tx, person.id, "declined");
    await addAgentEvent(tx, {
      ...{ employeeId: person.id, letterId: letter.id, kind: "status_change" },
      summary: "The offer was declined",
      reason: `They wrote: “${item.words}”`,
    });
  });
  say(reaction, wording.declined, "They declined.");
  reaction.alerts.push(`${name} declined the offer.`);
}

async function reactToWithdrawal({ person, letter }: ReplyContext, reaction: Reaction) {
  if (!(await findOpenChange(person.id))) return;
  reaction.saves.push(async (tx) => {
    await closeOpenChange(tx, person.id, "replaced");
    await setStatus(tx, person.id, "offered");
  });
  say(reaction, `Thank you, we've noted that. Your letter stays as it is. ${wording.sayAccept}`, "They took back their request.");
  reaction.alerts.push(`${letter.terms.fromRecord.name} took back the change they had asked for.`);
}

function reactToTime({ items, person }: ReplyContext, reaction: Reaction) {
  const [item] = pick(items, "needs_time");
  if (!item || !person.startDate || !OPEN_STATUSES.includes(person.status)) return;
  const acceptBy = acceptByDate(person.startDate);
  const until = item.untilDate && /^\d{4}-\d{2}-\d{2}$/.test(item.untilDate) ? item.untilDate : null;
  if (!until) return say(reaction, wording.takeTime(letterDate(acceptBy)), "They need time and named no date.");
  const isInTime = until <= acceptBy;
  say(
    reaction,
    isInTime ? wording.dateAgreed(letterDate(until)) : wording.dateTooLate(letterDate(acceptBy)),
    isInTime ? `They will answer by ${letterDate(until)}.` : "They asked for more time than there is.",
  );
}

async function reactToQuestions({ items, person, letter }: ReplyContext, reaction: Reaction) {
  const questions = pick(items, "policy_question");
  const answers = await Promise.all(
    questions.map((item) =>
      person.country
        ? answerFromPolicy(item.question ?? item.words, person.country, letter.terms.fromRecord)
        : { found: false as const, why: "The person has no country." },
    ),
  );
  answers.forEach((answer, index) => {
    if (!answer.found) return ask(reaction, [questions[index]], answer.why, wording.checking);
    say(reaction, answer.text, "Answered from the policy.");
    reaction.policies.push(...answer.policies);
    if (!answer.isComplete) {
      ask(reaction, [questions[index]], "The policy answers only a part of this. The agent told them what it says.", wording.checkingRest);
    }
  });
}

function reactToUnclear({ items, letter }: ReplyContext, reaction: Reaction) {
  const [item] = pick(items, "unclear");
  if (!item) return;
  const question = item.question?.trim();
  const isUsable = question && question.length <= 250 && checkReplyText(question, letter.terms.fromRecord, []).length === 0;
  say(reaction, isUsable ? `Could you help us with one question? ${question}` : "Could you tell us a little more about what you mean?", "Something in the reply wasn't clear.");
}

function pick(items: ReplyItem[], kind: ReplyItem["kind"]): ReplyItem[] {
  return items.filter((item) => item.kind === kind);
}

/** Leaves something to the manager, and tells the candidate that it is being looked at. */
function ask(reaction: Reaction, items: ReplyItem[], why: string, paragraph?: string) {
  if (items.length === 0) return;
  reaction.questions.push(...items.map(({ words }) => ({ words, why })));
  if (paragraph) say(reaction, reaction.paragraphs.length > 0 ? wording.checkingRest : paragraph, "The manager was asked.");
}
