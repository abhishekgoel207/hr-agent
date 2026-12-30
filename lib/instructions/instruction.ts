import type { DocumentCountry } from "../context/schema";
import type { EmploymentType } from "../db/schema";
import { countryNames } from "../friendly-names";

/** The most standing instructions that can be saved. */
export const MAX_INSTRUCTIONS = 50;

/** Something the manager wants done from now on, and who it applies to. */
export type InstructionText = {
  country: DocumentCountry;
  /** Empty means that it is for both. */
  employmentType: EmploymentType | null;
  /** The moment it applies, such as "at the start of an onboarding". */
  pattern: string;
  suggestedAction: string;
};

export type Instruction = InstructionText & { id: string };

/** Shown in the chat with a button. Nothing happens until the manager presses it. */
export type InstructionCard =
  | { type: "save"; proposalId: string; wording: string; replaces: string[] }
  | { type: "forget"; instructionId: string; wording: string };

/** Such as "For full-time hires in India, at the start of an onboarding: ask for the reporting manager." */
export function describeInstruction({ pattern, suggestedAction, ...scope }: InstructionText): string {
  const when = pattern.trim().replace(/[.,:]$/, "");
  const action = suggestedAction.trim().replace(/\.$/, "");
  return `For ${describeScope(scope)}, ${lowerFirst(when)}: ${lowerFirst(action)}.`;
}

export function describeScope({
  country,
  employmentType,
}: Pick<InstructionText, "country" | "employmentType">): string {
  const who = {
    full_time: "full-time hires",
    contractor: "contractors",
    any: "everyone",
  }[employmentType ?? "any"];
  if (country === "BOTH") return who;
  return `${who} in ${country === "US" ? "the " : ""}${countryNames[country]}`;
}

type Person = { country: "IN" | "US" | null; employmentType: EmploymentType | null };

/** Whether an instruction can apply to a person. A detail that isn't known yet rules nothing out. */
export function appliesTo(instruction: InstructionText, person: Person): boolean {
  const { country, employmentType } = instruction;
  return (
    (country === "BOTH" || !person.country || country === person.country) &&
    (!employmentType || !person.employmentType || employmentType === person.employmentType)
  );
}

function lowerFirst(text: string): string {
  // Leaves words such as "PAN" or "HR" alone.
  return /^\p{Lu}(\p{Ll}|\s)/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}
