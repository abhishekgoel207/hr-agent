import "server-only";
import type { Country } from "../db/schema";
import type { PolicyText } from "./add-policy-text";
import { chooseSections, openAddedPolicy, type AddedPolicy, type OpenPolicy } from "./open-policy";

/** The policy text that a letter gets, and what of it is new. */
export type LetterPolicies = { texts: PolicyText[]; added: AddedPolicy[]; isNew: AddedPolicy[] };

export type TakenPolicy = { ok: true; text: PolicyText; added: AddedPolicy } | { ok: false; reasons: string[] };

/** The text of some sections of a policy, or of all of them. */
export function takePolicy(opened: OpenPolicy, numbers?: number[]): TakenPolicy {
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

/** The same text that the last version of a letter already has. */
export async function takeAgain(added: AddedPolicy, country: Country | null): Promise<TakenPolicy> {
  const opened = await openAddedPolicy(added, country);
  if (!opened.ok) return { ok: false, reasons: [opened.reason] };
  return takePolicy(opened, added.sections.map(({ number }) => number));
}

export function isAlreadyThere(before: AddedPolicy[], added: AddedPolicy): boolean {
  return before.some((one) => policyKey(one) === policyKey(added));
}

/** The same for the same sections of the same file. */
function policyKey({ documentId, fingerprint, sections }: AddedPolicy): string {
  return [documentId, fingerprint, ...sections.map(({ number }) => number)].join();
}
