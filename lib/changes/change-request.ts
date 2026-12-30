import type { ProposedChanges } from "../db/proposed-changes";

export type ChangeKind = "policy_text" | "name_spelling" | "pay" | "start_date" | "designation" | "state" | "exception" | "other";

/** One thing a candidate asked for, and what it would change. */
export type ChangeRequest = {
  kind: ChangeKind;
  /** Their own words. */
  words: string;
  /** In a few plain words, such as "Salary". */
  what: string;
  current: string | null;
  requested: string;
  reason: string | null;
  /** New details for the record, once a version with them is approved. */
  changes: ProposedChanges;
  /** A line for the end of the letter, when no detail or policy fits. */
  extraTerm: string | null;
  /** The policy whose text is added, word for word. */
  policyId: string | null;
  /** Why it can't be put into a letter, or null when it can. */
  problem: string | null;
  /** What to ask the candidate first, because something is missing. */
  question: string | null;
};

/** The two things the agent may do alone. Code checks the finished letter again. */
export function isForAgent({ kind, problem }: ChangeRequest): boolean {
  return problem === null && (kind === "policy_text" || kind === "name_spelling");
}

/** A newer wish about the same thing takes the place of the earlier one. */
export function mergeRequests(earlier: ChangeRequest[], newer: ChangeRequest[]): ChangeRequest[] {
  return [...earlier.filter((old) => !newer.some((one) => isSameThing(old, one))), ...newer];
}

function isSameThing(one: ChangeRequest, other: ChangeRequest): boolean {
  if (one.kind !== other.kind) return false;
  if (one.kind === "policy_text") return one.policyId === other.policyId;
  if (one.kind === "exception" || one.kind === "other") return one.what.toLowerCase() === other.what.toLowerCase();
  // A bonus and a salary are both pay, but not the same thing.
  return one.extraTerm === null || other.extraTerm === null ? one.extraTerm === other.extraTerm : one.what.toLowerCase() === other.what.toLowerCase();
}

/** All new details together. */
export function joinChanges(requests: ChangeRequest[]): ProposedChanges {
  return Object.assign({}, ...requests.map(({ changes }) => changes)) as ProposedChanges;
}
