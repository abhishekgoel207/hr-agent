import "server-only";
import { z } from "zod";
import { acceptByDate } from "../business-days";
import type { EmployeeRecord } from "../db/employee-record";
import type { ProposedChanges } from "../db/proposed-changes";
import { listNumbers } from "../letters/answers";
import { readTerms } from "../letters/record-values";
import { describePay } from "../pay";
import { letterDate, today } from "../today";
import type { ChangeKind, ChangeRequest } from "./change-request";
import { choosePolicy } from "./choose-policy";
import { isSpellingFix } from "./name-spelling";

export const changeKinds = ["policy_text", "name_spelling", "pay", "start_date", "designation", "state", "exception", "other"] as const satisfies ChangeKind[];

/** What the LLM reads out of a wish. Our code checks every value before it counts. */
export const changeInput = z.object({
  kind: z.enum(changeKinds),
  what: z.string().max(80).describe('What it is about, such as "Salary" or "Extra days off". Never an amount.'),
  requested: z.string().max(300).describe('What they ask for, as one short and complete line, such as "5 extra days of paid time off a year".'),
  amount: z.number().optional().describe("Only for a new salary or rate: the full new number. 26 lakh is 2600000. Leave it out for a bonus or an allowance."),
  date: z.string().optional().describe("Only for start_date: the new date as YYYY-MM-DD."),
  text: z.string().max(200).optional().describe("Only for designation or state: the new one. For name_spelling: the full name as it should be. For policy_text: which policy or topic."),
  reason: z.string().max(300).optional().describe("Why they ask, if they say so. Leave out health, family and other personal details."),
});
export type ChangeInput = z.infer<typeof changeInput>;

type Wish = { words: string; change: ChangeInput };

/** Turns one wish into what it would change. The source is the text that every value must stand in. */
export async function readRequest({ words, change }: Wish, person: EmployeeRecord, source: string): Promise<ChangeRequest> {
  const { kind, what, requested, reason } = change;
  const found = await readers[kind](change, person, `${source}\n${words}`);
  return {
    ...{ kind, words, what, requested, reason: reason?.trim() || null },
    ...{ current: null, changes: {}, extraTerm: null, policyId: null, problem: null, question: null },
    ...found,
  };
}

type Reader = (change: ChangeInput, person: EmployeeRecord, source: string) => Promise<Partial<ChangeRequest>> | Partial<ChangeRequest>;

const readers: Record<ChangeKind, Reader> = {
  pay: readPay,
  start_date: readStartDate,
  name_spelling: readName,
  policy_text: readPolicy,
  designation: ({ text }, { designation }) => readWord(text, designation, (value) => ({ designation: value })),
  state: ({ text }, { stateRegion }) => readWord(text, stateRegion, (value) => ({ stateRegion: value })),
  exception: ({ requested }) => ({ current: "As in the policies", extraTerm: requested }),
  other: () => ({ problem: "This isn't something the agent can put into a letter. Other wording is changed in the template." }),
};

function readPay({ amount, requested }: ChangeInput, { pay }: EmployeeRecord, source: string): Partial<ChangeRequest> {
  const current = pay && describePay(pay);
  if (amount && pay) {
    // The LLM must not turn a number into another one.
    if (!listNumbers(source).includes(amount)) return { current, problem: "The new amount isn't clear from their words." };
    const next = { ...pay, amount };
    return { current, requested: describePay(next), changes: { pay: next } };
  }
  if (/\d/.test(requested)) return { current: "Not in the letter", extraTerm: requested };
  return { current, problem: "They named no amount.", question: "What amount did you have in mind?" };
}

function readStartDate({ date }: ChangeInput, { startDate }: EmployeeRecord): Partial<ChangeRequest> {
  const current = startDate && letterDate(startDate);
  if (!date || !z.iso.date().safeParse(date).success) {
    return { current, problem: "They named no date.", question: "Which start date would work for you?" };
  }
  const acceptBy = acceptByDate(date);
  return {
    ...{ current, requested: letterDate(date), changes: { startDate: date } },
    problem: acceptBy < today() ? `With this start date, the accept-by date would be ${letterDate(acceptBy)}, which has already passed.` : null,
  };
}

function readName({ text }: ChangeInput, person: EmployeeRecord, source: string): Partial<ChangeRequest> {
  const current = readTerms(person).name;
  const name = text?.trim().replace(/\s+/g, " ");
  if (!name || !source.toLowerCase().includes(name.toLowerCase())) {
    return { current, problem: "The right spelling isn't clear from their words.", question: "How should your full name be spelled?" };
  }
  // Only a full name can be split safely. A single word is matched with the part it looks like.
  const { firstName, lastName } = person;
  const count = firstName.split(/\s+/).length;
  const words = name.split(" ");
  const changes: ProposedChanges =
    words.length === current.split(/\s+/).length
      ? { firstName: words.slice(0, count).join(" "), lastName: words.slice(count).join(" ") }
      : isSpellingFix(firstName, name)
        ? { firstName: name }
        : isSpellingFix(lastName, name)
          ? { lastName: name }
          : {};
  if (Object.keys(changes).length === 0) return { current, problem: "This is more than a spelling fix, so change the name yourself if it is right." };
  return { current, requested: `${changes.firstName ?? firstName} ${changes.lastName ?? lastName}`, changes };
}

async function readPolicy({ text, requested }: ChangeInput, { country }: EmployeeRecord): Promise<Partial<ChangeRequest>> {
  const policy = country && (await choosePolicy(text ?? requested, country));
  if (!policy) return { current: "Not in the letter", problem: "No policy clearly fits this." };
  return { current: "Not in the letter", requested: `The text of the policy “${policy.title}”`, policyId: policy.id };
}

function readWord(text: string | undefined, current: string | null, toChanges: (value: string) => ProposedChanges): Partial<ChangeRequest> {
  const value = text?.trim();
  return value ? { current, requested: value, changes: toChanges(value) } : { current, problem: "It isn't clear what they want instead." };
}
