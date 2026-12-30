import { z } from "zod";
import { findAnswer, type Answer } from "./answers";
import { isBlank } from "./blanks";
import { locatePlaces, type Place } from "./places";
import { ordinal, type RecordValues } from "./record-values";
import { isRecordSource } from "./sources";
import { endsWithCurrency, hasCurrency, tighten } from "./tighten";
import type { Paragraph, ParagraphEdit } from "./word-letter";

/** A correction to the places that were found. Everything else is filled as they say. */
export const planEntry = z.object({
  place: z.int().min(1).optional().describe("The number of a place. Leave it out to add a place that was missed."),
  paragraph: z.int().min(1).optional().describe("Only for a missed place: the number of its line."),
  text: z.string().max(400).optional().describe("Only for a missed place: the exact blank or sample detail, without the words around it."),
  source: z
    .string()
    .min(1)
    .max(120)
    .describe('What fills it: the name of a record detail, "answer:" and the name of an answer, or "leave" to keep it as it is.'),
  why: z.string().max(200).describe("What belongs here, or why it stays."),
});
export type PlanEntry = z.infer<typeof planEntry>;

type Sources = { record: RecordValues; answers: Answer[] };

/** Applies the agent's corrections to the places found in the template. */
export function correctPlaces(
  found: Place[],
  corrections: PlanEntry[],
  paragraphs: Paragraph[],
): { places: Place[]; reasons: string[] } {
  const places = [...found];
  const reasons: string[] = [];
  for (const { place: number, paragraph, text, source, why } of corrections) {
    const place = number ? found[number - 1] : locateMissed(paragraph, text, source, why, paragraphs, places);
    if (!place) {
      reasons.push(
        number
          ? `There is no place ${number}.`
          : `"${text ?? ""}" can't be found in line ${paragraph ?? "?"}, or it holds more than one detail or other words. Copy only the blank or the detail.`,
      );
    } else if (number) {
      places[number - 1] = { ...place, source, detail: why };
    } else {
      places.push(place);
    }
  }
  return { places, reasons };
}

function locateMissed(
  paragraph: number | undefined,
  text: string | undefined,
  source: string,
  detail: string,
  paragraphs: Paragraph[],
  places: Place[],
): Place | undefined {
  if (!paragraph) return undefined;
  const [place] = locatePlaces([{ paragraph, text: text ?? "", source, detail }], paragraphs);
  const isTaken = places.some(
    (other) => other.paragraph === paragraph && place && other.start < place.end && place.start < other.end,
  );
  return isTaken ? undefined : place;
}

/** Works out the exact changes to the letter, or why it can't be filled yet. */
export function toEdits(
  places: Place[],
  paragraphs: Paragraph[],
  sources: Sources,
): { edits: ParagraphEdit[]; reasons: string[] } {
  const edits: ParagraphEdit[] = [];
  const reasons: string[] = [];
  places.forEach((place, index) => {
    if (place.source === "leave") return;
    const { text } = paragraphs[place.paragraph - 1];
    const value = findValue(place, sources);
    if ("problem" in value) reasons.push(`Place ${index + 1}: ${value.problem}`);
    else if (!isExact(place, text)) reasons.push(`Place ${index + 1}: "${text.slice(place.start, place.end)}" doesn't look like this kind of detail.`);
    else edits.push(toEdit(place, text, value.text));
  });
  return { edits, reasons };
}

function findValue({ source, detail }: Place, { record, answers }: Sources): { text: string } | { problem: string } {
  const name = source === "ask" ? detail : /^answer:\s*(.+)$/i.exec(source)?.[1];
  if (name) {
    const answer = findAnswer(answers, name);
    return answer
      ? { text: answer.value }
      : { problem: `it needs "${name}", and there is no answer with that name. Add the manager's answer under exactly this name. If they didn't give one, ask them.` };
  }
  if (!isRecordSource(source)) {
    return { problem: `it isn't clear what belongs here. Say so in the plan with a source, or "leave".` };
  }
  const text = record[source];
  return text ? { text } : { problem: `the record has no ${source.replaceAll("_", " ")} for this person.` };
}

/** Whether the place holds only what its source replaces, and none of the words around it. */
function isExact({ start, end, source }: Place, text: string): boolean {
  const old = text.slice(start, end);
  if (!old.trim()) return true;
  const range = tighten(old, isRecordSource(source) ? source : "ask");
  return range !== null && range.start === 0 && range.end === old.length;
}

function toEdit({ paragraph, start, end, source }: Place, whole: string, value: string): ParagraphEdit {
  const [old, before, after] = [whole.slice(start, end), whole.slice(0, start), whole.slice(end)];
  let text = value;
  if (source === "pay" && !hasCurrency(old) && endsWithCurrency(before)) text = withoutCurrency(value);
  if (source.endsWith("_day") && /^\s+day\b/i.test(after)) text = ordinal(Number(value));
  if (source.endsWith("_year") && /\b20$/.test(before)) text = value.slice(2);
  if (/^(employment_type|engaged_through)$/.test(source) && /^\p{Ll}/u.test(old)) text = value.toLowerCase();
  // A sample detail in capital letters gets its new value in capital letters.
  if (!isBlank(old) && /\p{Lu}{2}/u.test(old) && !/\p{Ll}|\d/u.test(old)) text = value.toUpperCase();
  if (start === end && whole.trim()) {
    text = `${/\s$/.test(before) ? "" : " "}${text}${/^[\p{L}\p{N}]/u.test(after) ? " " : ""}`;
  }
  return { paragraph, start, end, value: text };
}

/** The template already gives the currency right before the blank, so "INR 24,00,000" becomes "24,00,000". */
function withoutCurrency(amount: string): string {
  return amount.replace(/^[A-Z]{3}\s/, "");
}
