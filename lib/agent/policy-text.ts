import "server-only";
import type { SavedLetter } from "../db/letters";
import type { EmployeeRecord } from "../db/employee-record";
import type { PolicyText } from "../policies/add-policy-text";
import { chooseSections, openAddedPolicy, type AddedPolicy, type OpenPolicy } from "../policies/open-policy";
import { fromLetter } from "../policies/section-letter";
import { isConfirmed } from "./confirmations";
import type { AgentRequest } from "./request";

/** Without sections it is the whole policy. */
export type PolicyChoice = { policyId: string; sections?: string[] };

/** The policy text that a letter gets, and what of it is new. */
export type LetterPolicies = { texts: PolicyText[]; added: AddedPolicy[]; isNew: AddedPolicy[] };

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
  const old = await Promise.all(kept.map((added) => openKept(person, added)));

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

type One = { ok: true; text: PolicyText; added: AddedPolicy } | { ok: false; reasons: string[] };

/** The agent forgets section letters between messages, so it must have read them in this one. */
function takeWanted(
  request: AgentRequest,
  person: EmployeeRecord,
  before: AddedPolicy[],
  { policyId, sections }: PolicyChoice,
): One {
  const opened = request.policies.get(policyId);
  if (!opened) {
    return { ok: false, reasons: ["Read this policy again with propose_policy_text first, for the same sections. Then use the policyId and the section letters that it returns."] };
  }

  const one = take(opened, sections?.map(fromLetter));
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

async function openKept(person: EmployeeRecord, added: AddedPolicy): Promise<One> {
  const opened = await openAddedPolicy(added, person.country);
  if (!opened.ok) return { ok: false, reasons: [opened.reason] };
  return take(opened, added.sections.map(({ number }) => number));
}

function take(opened: OpenPolicy, numbers?: number[]): One {
  const chosen = chooseSections(opened, numbers);
  if (!chosen.ok) return chosen;
  const { policy, fingerprint, outline } = opened;
  return {
    ok: true,
    text: { title: policy.title, outline, sections: chosen.sections },
    added: {
      ...{ documentId: policy.id, title: policy.title, versionNo: policy.versionNo, fingerprint },
      sections: chosen.sections.map(({ number, shortTitle }) => ({ number, title: shortTitle })),
      leftOut: outline.sections.filter((section) => !chosen.sections.includes(section)).map(({ shortTitle }) => shortTitle),
    },
  };
}

function isAlreadyThere(before: AddedPolicy[], added: AddedPolicy): boolean {
  return before.some((one) => policyKey(one) === policyKey(added));
}

/** The same for the same sections of the same file. */
function policyKey({ documentId, fingerprint, sections }: AddedPolicy): string {
  return [documentId, fingerprint, ...sections.map(({ number }) => number)].join();
}
