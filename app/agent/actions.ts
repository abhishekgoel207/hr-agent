"use server";

import { z } from "zod";
import { toOnboardingRecord, type OnboardingRecord } from "@/lib/agent/missing-details";
import { closeQuestion, sendAnswer, wordAnswer } from "@/lib/approvals/answer-question";
import { approveAndSend } from "@/lib/approvals/approve-letter";
import { askForChanges } from "@/lib/approvals/ask-for-changes";
import { declineChange, suggestInstead } from "@/lib/approvals/decide-change";
import { closeProblem, readReplyAgain, sendAgain } from "@/lib/approvals/fix-problem";
import { acceptLate, notYet } from "@/lib/approvals/late-acceptance";
import type { Outcome } from "@/lib/approvals/with-claim";
import { llmSettings } from "@/lib/ai/settings";
import { technicalNote } from "@/lib/composio/errors";
import { approvalSettings } from "@/lib/composio/settings";
import { readEmployee } from "@/lib/db/employee-record";
import { findCurrentLetter } from "@/lib/db/letters";
import { findProblem } from "@/lib/find-problem";
import { databaseCode } from "@/lib/postgres/errors";
import { catchUp } from "@/lib/replies/catch-up";
import { handleWaitingReplies } from "@/lib/replies/queue";
import type { ActivityLine } from "@/lib/waiting/activity-line";
import { listActivity } from "@/lib/waiting/list-activity";
import { MAX_COMMENT_LENGTH } from "@/lib/waiting/limits";

const uuid = z.uuid();
const comment = z.string().trim().min(1).max(MAX_COMMENT_LENGTH);

export async function pressApprove(id: string): Promise<Outcome> {
  return press(id, () => approveAndSend(id));
}

export async function pressAskForChanges(id: string, text: string): Promise<Outcome> {
  return pressWithText(id, text, (words) => askForChanges(id, words));
}

export async function pressDecline(id: string): Promise<Outcome> {
  return press(id, () => declineChange(id));
}

export async function pressSuggest(id: string, text: string): Promise<Outcome> {
  return pressWithText(id, text, (words) => suggestInstead(id, words));
}

export async function pressAcceptLate(id: string): Promise<Outcome> {
  return press(id, () => acceptLate(id));
}

export async function pressNotYet(id: string): Promise<Outcome> {
  return press(id, () => notYet(id));
}

export async function pressWordAnswer(id: string, text: string): Promise<Outcome> {
  return pressWithText(id, text, (words) => wordAnswer(id, words));
}

export async function pressSendAnswer(id: string, draftId: string): Promise<Outcome> {
  return press(id, () => sendAnswer(id, String(draftId)));
}

export async function pressCloseQuestion(id: string): Promise<Outcome> {
  return press(id, () => closeQuestion(id));
}

export async function pressSendAgain(id: string): Promise<Outcome> {
  return press(id, () => sendAgain(id));
}

export async function pressReadAgain(id: string): Promise<Outcome> {
  return press(id, async () => {
    const outcome = await readReplyAgain(id);
    if (!outcome.ok) return outcome;
    await handleWaitingReplies();
    return { ok: true, note: "The agent has read it again." };
  });
}

export async function pressCloseProblem(id: string): Promise<Outcome> {
  return press(id, () => closeProblem(id));
}

/** Asks Gmail for missed replies, then lets the agent handle everything that waits. */
export async function checkForReplies(): Promise<Outcome> {
  return run(async () => {
    const count = await catchUp();
    await handleWaitingReplies();
    return { ok: true, note: count === 0 ? "No missed replies." : `${count} missed ${count === 1 ? "email" : "emails"} found and handled.` };
  });
}

export type LoadedPerson = { record: OnboardingRecord; activity: ActivityLine[] };

/** One person's card and recent activity, as they are saved now. */
export async function loadPerson(id: string): Promise<LoadedPerson | null> {
  if ((await findProblem(["DATABASE_URL"])) || !uuid.safeParse(id).success) return null;
  try {
    const [record, letter, activity] = await Promise.all([readEmployee(id), findCurrentLetter(id), listActivity(id)]);
    return record ? { record: toOnboardingRecord(record, letter), activity } : null;
  } catch (error) {
    process.stderr.write(`Couldn't load a person (${databaseCode(error)}).\n`);
    return null;
  }
}

function pressWithText(id: string, text: string, work: (words: string) => Promise<Outcome>): Promise<Outcome> {
  const { data } = comment.safeParse(text);
  return data ? press(id, () => work(data)) : Promise.resolve({ ok: false, reason: `Write something first, up to ${MAX_COMMENT_LENGTH} characters.` });
}

async function press(id: string, work: () => Promise<Outcome>): Promise<Outcome> {
  return uuid.safeParse(id).success ? run(work) : { ok: false, reason: "Reload the page and try again." };
}

async function run(work: () => Promise<Outcome>): Promise<Outcome> {
  const problem = await findProblem([...approvalSettings, ...llmSettings, "DATABASE_URL"]);
  if (problem) return { ok: false, reason: problem };
  try {
    return await work();
  } catch (error) {
    // Says what broke, but never a name, pay or any words of an email.
    process.stderr.write(`A button on the Agent page failed. ${technicalNote(error)} (${databaseCode(error)})\n`);
    return { ok: false, reason: "Something didn't answer. Reload the page to see what was saved, then try again." };
  }
}
