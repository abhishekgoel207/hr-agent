import "server-only";
import type { EmployeeRecord } from "../db/employee-record";
import type { SavedLetter } from "../db/letters";
import type { LetterTerms } from "../letters/record-values";
import { isAlreadyThere } from "../policies/take-policy";
import { isSpellingFix } from "./name-spelling";

/**
 * Why a new version needs the manager's button. It is compared with the last
 * version that the manager approved, so small steps can't add up to a big one.
 * An empty list means that only policy text or the spelling of the name differs.
 */
export function whyManagerDecides(approved: SavedLetter | undefined, next: SavedLetter): string[] {
  if (!approved) return ["No version was ever approved by you."];
  const [old, now] = [approved.terms, next.terms];
  const same = (one: unknown, other: unknown) => JSON.stringify(one ?? null) === JSON.stringify(other ?? null);
  const names = Object.keys({ ...old.fromRecord, ...now.fromRecord }) as (keyof LetterTerms)[];
  const changed = names.filter((name) => name !== "name" && !same(old.fromRecord[name], now.fromRecord[name]));
  const { name } = old.fromRecord;
  const checks: [boolean, string][] = [
    [changed.length === 0, `It changes: ${changed.join(", ")}.`],
    [name === now.fromRecord.name || isSpellingFix(name, now.fromRecord.name), "The name changes by more than its spelling."],
    [approved.templateUsed.fingerprint === next.templateUsed.fingerprint, "The template was edited since the version you approved."],
    [same(old.places, now.places) && same(old.givenByManager, now.givenByManager), "It is filled in differently."],
    [same(old.extraTerms, now.extraTerms), "It has other additional terms."],
    [(old.policies ?? []).every((policy) => isAlreadyThere(now.policies ?? [], policy)), "Policy text that you approved is changed or missing."],
    [now.passedReview === true, "The automatic check found something in the finished letter, or didn't run."],
  ];
  return checks.flatMap(([isFine, reason]) => (isFine ? [] : [reason]));
}

/** What a proposal may change on the record without the manager: the name, and nothing else. */
export function isNameOnly({ proposedChanges }: SavedLetter, person: EmployeeRecord): boolean {
  const { firstName, lastName, ...rest } = proposedChanges ?? {};
  const [before, after] = [`${person.firstName} ${person.lastName}`, `${firstName ?? person.firstName} ${lastName ?? person.lastName}`];
  return Object.values(rest).every((value) => value === undefined) && (before === after || isSpellingFix(before, after));
}
