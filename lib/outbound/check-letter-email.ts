import type { LetterTerms } from "../letters/record-values";
import { findAmounts } from "../instructions/check-instruction";
import { findDates, isKnownDate } from "./find-dates";

const MAX_WORDS = 150;

type EmailText = { subject: string; body: string };

/** Why the email that goes with a letter can't be used yet. An empty list means that it fits the letter. */
export function checkLetterEmail({ subject, body }: EmailText, terms: LetterTerms): string[] {
  const { name, designation, startDate, acceptBy } = terms;
  const all = `${subject}\n${body}`;
  const has = (text: string | null) => text !== null && all.toLowerCase().includes(text.toLowerCase());
  const otherDates = findDates(all).filter((date) => !isKnownDate(date, [startDate, acceptBy]));
  const checks: [boolean, string][] = [
    [has(name.split(" ")[0]), `It must greet ${name.split(" ")[0]} by name.`],
    [has(designation), `It must name the role exactly: ${designation}.`],
    [has(startDate), `It must give the start date exactly: ${startDate}.`],
    [has(acceptBy), `It must ask for an answer by exactly this date: ${acceptBy}.`],
    [/\bI accept\b/.test(body), 'It must say how to accept: reply "I accept".'],
    [/attach/i.test(body), "It must say that the letter is attached."],
    [findAmounts(all).length === 0, "It must not mention pay or any amount."],
    [otherDates.length === 0, `It has a date that isn't in the letter: ${otherDates.join(", ")}.`],
    [body.trim().split(/\s+/).length < MAX_WORDS, `It must have fewer than ${MAX_WORDS} words.`],
    [subject.trim().length > 0 && subject.length <= 150 && !/[\r\n]/.test(subject), "It needs a short subject on one line."],
  ];
  return checks.flatMap(([isRight, problem]) => (isRight ? [] : [problem]));
}
