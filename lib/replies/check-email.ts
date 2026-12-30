import { findAmounts } from "../instructions/check-instruction";
import type { LetterTerms } from "../letters/record-values";
import { findDates, isKnownDate } from "../outbound/find-dates";

const MAX_WORDS = 350;
const NUMBER = /\d+(?:[.,]\d+)*/g;

/** Why the agent may not send this text by itself. The sources are the texts it may take numbers and dates from. */
export function checkReplyText(text: string, terms: LetterTerms, sources: string[]): string[] {
  const reasons: string[] = [];
  const known = [terms.startDate, terms.acceptBy, ...sources.flatMap(findDates)];
  const otherDates = findDates(text).filter((date) => !isKnownDate(date, known));
  const numbers = new Set([...sources, ...known.filter((one) => one !== null)].join(" ").match(NUMBER));
  const otherNumbers = (text.match(NUMBER) ?? []).filter((number) => !numbers.has(number));

  if (mentionsPay(text, terms) || (hasAmount(text) && !hasAmount(sources.join("\n")))) reasons.push("It mentions pay.");
  if (otherDates.length > 0) reasons.push("It has a date that isn't in the letter or the policy.");
  if (otherNumbers.length > 0) reasons.push("It has a number that isn't in the letter or the policy.");
  if (text.split(/\s+/).length > MAX_WORDS) reasons.push("It is too long.");
  return reasons;
}

/** An amount such as an expense limit is fine when the policy gives it. The number itself is checked above. */
function hasAmount(text: string): boolean {
  return findAmounts(text).length > 0;
}

function mentionsPay(text: string, { pay }: LetterTerms): boolean {
  return pay !== null && text.includes(pay);
}
