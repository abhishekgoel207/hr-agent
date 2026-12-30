import { z } from "zod";
import { describeAmount } from "../pay";
import { letterDate } from "../today";

/** A detail that isn't in the record, as the manager gave it. */
export type Answer = { name: string; value: string };

export const answerInput = z.object({
  name: z.string().min(1).max(100).describe('What it is, such as "Reporting manager".'),
  value: z
    .string()
    .min(1)
    .max(500)
    .describe("In the manager's own words. A date as YYYY-MM-DD. An amount as the currency and digits, such as INR 50000."),
  kind: z.enum(["text", "date", "amount"]),
});
type AnswerInput = z.infer<typeof answerInput>;

type Message = { role: "user" | "assistant"; text: string };

/** Checks each new answer against what the manager wrote, and words it for a letter. */
export function readAnswers(
  given: AnswerInput[],
  saved: Answer[],
  messages: Message[],
): { answers: Answer[]; reasons: string[] } {
  const words = listManagerWords(messages);
  const answers = new Map(saved.map((answer) => [nameKey(answer.name), answer]));
  const reasons: string[] = [];

  for (const { name, value, kind } of given) {
    const written = kind === "text" ? value.trim() : wordValue(value.trim(), kind);
    if (written && isSame(answers.get(nameKey(name))?.value, written)) continue;
    if (!written || !isFromManager(value.trim(), kind, words)) {
      reasons.push(
        `The manager didn't say "${value}" for "${name}" in this chat. Use their own words, or ask them. Never fill in something they didn't say.`,
      );
      continue;
    }
    answers.set(nameKey(name), { name: name.trim(), value: written });
  }
  return { answers: [...answers.values()], reasons };
}

export function findAnswer(answers: Answer[], name: string): Answer | undefined {
  return answers.find((answer) => nameKey(answer.name) === nameKey(name));
}

/** The manager's messages, and any reply of the agent that they answered with a clear yes. */
function listManagerWords(messages: Message[]): string[] {
  return messages.flatMap(({ role, text }, index) => {
    if (role === "user") return [text];
    const next = messages[index + 1];
    const isAgreed = next?.role === "user" && /^\W*(yes|yep|yeah|ok|okay|correct|right|sure|go ahead|agreed|confirmed|looks good|that's right)\b/i.test(next.text);
    return isAgreed ? [text] : [];
  });
}

function isFromManager(value: string, kind: AnswerInput["kind"], texts: string[]): boolean {
  if (kind === "date") return texts.some((text) => mentionsDate(text, value));
  if (kind === "amount") return texts.some((text) => listNumbers(text).includes(readAmount(value)?.amount ?? NaN));
  return texts.some((text) => ` ${plain(text)} `.includes(` ${plain(value)} `));
}

function wordValue(value: string, kind: "date" | "amount"): string | null {
  if (kind === "date") return z.iso.date().safeParse(value).success ? letterDate(value) : null;
  const amount = readAmount(value);
  return amount && describeAmount(amount);
}

function readAmount(value: string) {
  const [, currency, digits] = /^(INR|USD)\s*([\d,]+(?:\.\d{1,2})?)$/i.exec(value) ?? [];
  if (!digits) return null;
  return {
    currency: currency.toUpperCase() as "INR" | "USD",
    amount: Number(digits.replaceAll(",", "")),
  };
}

const sizes: Record<string, number> = {
  k: 1e3, thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5,
  crore: 1e7, crores: 1e7, m: 1e6, million: 1e6,
};

/** Every number in a text, with "5 lakh" read as 500000. */
export function listNumbers(text: string): number[] {
  return [...text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*([a-z]+)?/gi)].map(([, digits, word]) => {
    const number = Number(digits.replaceAll(",", ""));
    return Math.round(number * (sizes[word?.toLowerCase()] ?? 1) * 100) / 100;
  });
}

/** Whether a text names this day and month, and doesn't name only another year. */
function mentionsDate(text: string, date: string): boolean {
  const [year, month, day] = date.split("-");
  const plainText = text.toLowerCase();
  if (plainText.includes(date)) return true;

  const monthName = letterDate(date).slice(0, 3).toLowerCase();
  const hasDay = new RegExp(`\\b0?${Number(day)}(st|nd|rd|th)?\\b`).test(plainText);
  const hasMonth =
    new RegExp(`\\b${monthName}`).test(plainText) ||
    new RegExp(`\\b0?${Number(month)}[/.-]|[/.-]0?${Number(month)}[/.-]`).test(plainText);
  const years: string[] = plainText.match(/\b20\d\d\b/g) ?? [];
  return hasDay && hasMonth && (years.length === 0 || years.includes(year));
}

function nameKey(name: string): string {
  return plain(name).replaceAll(" ", "");
}

function isSame(one: string | undefined, other: string): boolean {
  return one !== undefined && plain(one) === plain(other);
}

/** Only letters and digits count, so that "9:30 AM" and "9.30 am" are the same. */
function plain(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
