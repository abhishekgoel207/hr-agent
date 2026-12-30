import "server-only";
import type { EmployeeRecord } from "../db/employee-record";
import { readTerms } from "../letters/record-values";

/** How long a question to the manager stays open. */
const OPEN_FOR_MS = 60 * 60 * 1000;

type Question = { requestId: string; askedAt: number };

// Kept on globalThis so that a reload while you develop keeps it. A restart
// forgets it, which is safe: the manager is simply asked again.
const shared = globalThis as typeof globalThis & {
  openQuestions?: Map<string, Question>;
};

/**
 * Whether the manager really had a chance to answer a question. The LLM's word
 * isn't enough: the question must have come up in an earlier request, so that
 * the manager has replied since. Otherwise it is noted as asked now.
 */
export function isConfirmed(
  question: string,
  requestId: string,
  claimedByAgent: boolean,
): boolean {
  const questions = (shared.openQuestions ??= new Map());
  const asked = questions.get(question);
  const wasAskedBefore =
    asked !== undefined &&
    asked.requestId !== requestId &&
    Date.now() - asked.askedAt < OPEN_FOR_MS;

  if (wasAskedBefore) return claimedByAgent;
  questions.set(question, { requestId, askedAt: Date.now() });
  return false;
}

/** Two people with this name need the manager's word. */
export function nameQuestion(fullName: string): string {
  return `name:${fullName.toLowerCase()}`;
}

/**
 * Drafting needs a go-ahead for these exact terms with this template. After a
 * change the manager is asked again.
 */
export function draftQuestion(record: EmployeeRecord, templateId: string): string {
  return `draft:${record.id}:${templateId}:${JSON.stringify(readTerms(record))}`;
}

/** Forgets a question once its answer has been used. */
export function closeQuestion(question: string) {
  shared.openQuestions?.delete(question);
}
