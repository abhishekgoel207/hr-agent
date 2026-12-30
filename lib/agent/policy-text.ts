import "server-only";
import type { SavedLetter } from "../db/letters";
import type { EmployeeRecord } from "../db/employee-record";
import type { AddedPolicy, OpenPolicy } from "../policies/open-policy";
import { fromLetter } from "../policies/section-letter";
import { isAlreadyThere, takeAgain, takePolicy, type LetterPolicies, type TakenPolicy } from "../policies/take-policy";
import { isConfirmed } from "./confirmations";
import type { AgentRequest } from "./request";

/** Without sections it is the whole policy. */
export type PolicyChoice = { policyId: string; sections?: string[] };

type Chosen = ({ ok: true } & LetterPolicies) | { ok: false; reasons: string[] };

/** One question for each section, so that the manager can also agree to only some of them. */
export function policyQuestion(person: EmployeeRecord, { policy, fingerprint }: OpenPolicy, section: number): string {
  return `policy:${person.id}:${policy.id}:${fingerprint}:${section}`;
}

/**
 * The policy text already in the letter stays, unless it is removed or replaced.
 * New text needs the manager's word for these exact sections.
 */
export async function chooseLetterPolicies(
  request: AgentRequest,
  person: EmployeeRecord,
  latest: SavedLetter | undefined,
  { wanted, removed }: { wanted: PolicyChoice[]; removed: string[] },
): Promise<Chosen> {
  const before = latest?.terms.policies ?? [];
  const asked = wanted.map((choice) => takeWanted(request, person, before, choice));
  const titles = asked.flatMap((one) => (one.ok ? [one.added.title.toLowerCase()] : []));
  const kept = before.filter(
    ({ documentId, title }) => !removed.includes(documentId) && !titles.includes(title.toLowerCase()),
  );
  const old = await Promise.all(kept.map((added) => takeAgain(added, person.country)));

  const all = [...old, ...asked];
  const reasons = all.flatMap((one) => (one.ok ? [] : one.reasons));
  if (reasons.length > 0) return { ok: false, reasons };
  const good = all.filter((one) => one.ok);
  return {
    ok: true,
    texts: good.map(({ text }) => text),
    added: good.map(({ added }) => added),
    isNew: asked.flatMap((one) => (one.ok && !isAlreadyThere(before, one.added) ? [one.added] : [])),
  };
}

/** The agent forgets section letters between messages, so it must have read them in this one. */
function takeWanted(
  request: AgentRequest,
  person: EmployeeRecord,
  before: AddedPolicy[],
  { policyId, sections }: PolicyChoice,
): TakenPolicy {
  const opened = request.policies.get(policyId);
  if (!opened) {
    return { ok: false, reasons: ["Read this policy again with propose_policy_text first, for the same sections. Then use the policyId and the section letters that it returns."] };
  }

  const one = takePolicy(opened, sections?.map(fromLetter));
  if (!one.ok || isAlreadyThere(before, one.added)) return one;
  const answers = one.added.sections.map(({ number }) =>
    isConfirmed(policyQuestion(person, opened, number), request.id, true),
  );
  if (answers.every(Boolean)) return one;
  return {
    ok: false,
    reasons: [`The manager hasn't agreed to these exact sections of "${opened.policy.title}" yet. Name each section in your reply and ask them. Add the text after they answer.`],
  };
}
