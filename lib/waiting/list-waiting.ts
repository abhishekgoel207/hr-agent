import "server-only";
import type { ChangeDetails, LateYesDetails, LetterRequest, ProblemDetails, QuestionDetails } from "../approvals/action-details";
import { acceptByDate } from "../business-days";
import { listOpenActions, type Action } from "../db/actions";
import { readEmployee } from "../db/employee-record";
import { listLeftAlone } from "../db/inbound-emails";
import { describePolicy, findLetter, type SavedLetter } from "../db/letters";
import { findOutboundByKey } from "../db/outbound-emails";
import { driveFileLink } from "../links";
import { reportStuck } from "../outbound/send-and-report";
import { letterDate, today } from "../today";
import type { LeftAlone, LetterDetails, WaitingCard } from "./waiting-card";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Everything that waits for the manager, oldest first. */
export async function listWaiting(): Promise<{ cards: WaitingCard[]; leftAlone: LeftAlone[] }> {
  await reportStuck();
  const [actions, leftAlone] = await Promise.all([listOpenActions(), listLeftAlone()]);
  return {
    cards: await Promise.all(actions.map(toCard)),
    leftAlone: leftAlone.map(({ id, sender, outcome, sentAt }) => ({ id, sender, outcome: outcome ?? "", sentAt: sentAt.toISOString() })),
  };
}

async function toCard(action: Action): Promise<WaitingCard> {
  const { id, employeeId, actionType: type, actionDetails, letterId, reason } = action;
  const [person, letter, alert] = await Promise.all([
    readEmployee(employeeId),
    letterId ? findLetter(letterId) : undefined,
    type === "approve_letter" ? findOutboundByKey(`alert:${id}`) : undefined,
  ]);
  const acceptBy = person?.startDate ? acceptByDate(person.startDate) : null;
  const isApproval = type === "approve_letter" || type === "approve_change";
  return {
    ...{ id, type, employeeId, summary: action.summary, askedAt: action.occurredAt.toISOString() },
    name: person ? `${person.firstName} ${person.lastName}` : "Unknown",
    letter: isApproval && letter ? describeLetter(letter) : null,
    request: type === "approve_letter" ? (actionDetails as LetterRequest) : null,
    change: type === "approve_change" ? describeChange(actionDetails as ChangeDetails, acceptBy) : null,
    problem: type === "fix_problem" ? describeProblem(actionDetails as ProblemDetails, reason, action.summary) : null,
    lateYes: type === "late_acceptance" ? { words: (actionDetails as LateYesDetails).words, acceptBy: acceptBy && letterDate(acceptBy) } : null,
    question: type === "answer_question" ? describeQuestion(actionDetails as QuestionDetails) : null,
    isAlertMissing: type === "approve_letter" && alert?.state !== "sent",
  };
}

const termNames: [keyof SavedLetter["terms"]["fromRecord"], string][] = [
  ["name", "Name"],
  ["email", "Email"],
  ["designation", "Designation"],
  ["employmentType", "Type"],
  ["pay", "Pay"],
  ["country", "Country"],
  ["state", "State or region"],
  ["startDate", "Start date"],
  ["acceptBy", "Accept by"],
  ["engagedThrough", "Engaged through"],
  ["parentCompany", "Parent company"],
];

function describeLetter({ versionNo, terms, templateUsed, changeSummary, drivePdfFileId, candidateEmail }: SavedLetter): LetterDetails | null {
  if (!drivePdfFileId || !candidateEmail) return null;
  const { fromRecord, givenByManager, policies = [], extraTerms = [], pleaseCheck } = terms;
  const { to, subject, body } = candidateEmail;
  return {
    ...{ versionNo, extraTerms, pleaseCheck, whatChanged: changeSummary, template: templateUsed.title },
    terms: [
      ...termNames.flatMap(([key, label]): [string, string][] => {
        const value = fromRecord[key];
        if (!value) return [];
        return [[label, key === "pay" ? `${value} ${fromRecord.payPeriod === "hour" ? "an hour" : "a year"}` : value]];
      }),
      ...givenByManager.map(({ name, value }): [string, string] => [name, value]),
    ],
    policies: policies.map(describePolicy),
    pdfLink: driveFileLink(drivePdfFileId),
    email: { to, subject, body },
  };
}

function describeChange({ requests, round, notPrepared, policies }: ChangeDetails, acceptBy: string | null): WaitingCard["change"] {
  return {
    ...{ round, notPrepared, policies },
    requests: requests.map(({ what, words, current, requested, reason, problem }) => ({ what, words, current, requested, reason, problem })),
    daysLeft: acceptBy ? Math.round((Date.parse(acceptBy) - Date.parse(today())) / DAY_MS) : null,
  };
}

function describeProblem({ outboundId, inboundId }: ProblemDetails, reason: string | null, summary: string): WaitingCard["problem"] {
  return { reason: reason ?? "", canSendAgain: Boolean(outboundId), canReadAgain: Boolean(inboundId) && summary.startsWith("The agent couldn't") };
}

function describeQuestion({ words, why, draft }: QuestionDetails): WaitingCard["question"] {
  return { words, why, draft: draft ?? null };
}
