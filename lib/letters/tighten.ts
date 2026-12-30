import { findBlanks } from "./blanks";
import { dateSources, nameSources } from "./sources";

type Range = { start: number; end: number };

const CURRENCY = "(?:₹|\\$|(?:Rs\\.?|INR|USD|US\\$)(?![a-z]))";
const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?";
const NUMBER_WORD =
  "\\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakhs?|lacs?|crores?|million|billion)\\b";
const TITLE = "(?:Mr|Ms|Mrs|Miss|Mx|Dr|Shri|Smt)\\.?\\s+";

/** What a sample detail of each kind looks like. */
const shapes = {
  email: /[^\s@<>()"“”]+@[^\s@<>()"“”]+\.[a-z]{2,}/giu,
  pay: new RegExp(`${CURRENCY}?\\s*\\d[\\d,]*(?:\\.\\d+)?`, "giu"),
  pay_in_words: new RegExp(`${NUMBER_WORD}(?:(?:\\s+and\\s+|[\\s-]+)${NUMBER_WORD})*`, "giu"),
  date: new RegExp(
    `\\d{1,2}(?:st|nd|rd|th)?(?:\\s+day)?(?:\\s+of)?[\\s-]+${MONTH},?[\\s-]+\\d{4}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{1,4}`,
    "giu",
  ),
};

/** Words that never belong to a name, so a longer match took in too much. */
const NOT_A_NAME = /\b(dear|to|hi|hello|letter|appointment|agreement|offer|we|you|your|the|and|is|as|at|for|of)\b/i;

/**
 * Cuts a piece of text down to the blank or the sample detail in it, so that the
 * words around it always stay. Returns nothing when it can't tell which part that is.
 */
export function tighten(text: string, source: string): Range | null {
  const blanks = findBlanks(text);
  if (blanks.length > 0) return tightenBlank(text, blanks);
  if (source === "leave") return trim(text);

  const isFullDate = /^(start|accept_by|letter)_date$/.test(source);
  const shape = isFullDate ? shapes.date : shapes[source as keyof typeof shapes];
  if (shape) return onlyMatch(text, shape);
  if ((dateSources as readonly string[]).includes(source)) return trim(text);

  const range = trim(text);
  const words = range && text.slice(range.start, range.end);
  if (!range || !words) return null;
  if ((nameSources as readonly string[]).includes(source)) return tightenName(text, range);
  if (source === "designation" && /^(as|the|a|an|position|role)\b|\b(at|with)\b/i.test(words)) return null;
  return words.split(/\s+/).length <= 15 ? range : null;
}

function tightenBlank(text: string, blanks: Range[]): Range | null {
  const [first, last] = [blanks[0], blanks[blanks.length - 1]];
  const between = blanks.slice(1).map((blank, index) => text.slice(blanks[index].end, blank.start));
  if (between.some((words) => /[\p{L}\p{N}]/u.test(words))) return null;
  // "20__" is one year, and "$____" is one amount.
  const [before] = new RegExp(`(?:\\b20|${CURRENCY}\\s*)$`, "i").exec(text.slice(0, first.start)) ?? [""];
  return { start: first.start - before.length, end: last.end };
}

function tightenName(text: string, { start, end }: Range): Range | null {
  const [greeting] = /^(?:(?:dear|to|hi|hello)[\s,:]+)+/i.exec(text.slice(start, end)) ?? [""];
  const name = text.slice(start + greeting.length, end);
  if (!name || NOT_A_NAME.test(name) || name.split(/\s+/).length > 6) return null;
  return { start: start + greeting.length, end };
}

function onlyMatch(text: string, shape: RegExp): Range | null {
  const matches = [...text.matchAll(shape)];
  if (matches.length !== 1) return null;
  const { index, 0: match } = matches[0];
  const spaces = match.length - match.trimStart().length;
  return { start: index + spaces, end: index + match.trimEnd().length };
}

/** Leaves out spaces, commas and the like at both ends, but keeps the dot of "Inc.". */
function trim(text: string): Range | null {
  const start = /^[\s,;:.()"“”'‘’-]*/.exec(text)?.[0].length ?? 0;
  const [ending] = /[\s,;:()"“”'‘’-]*$/.exec(text.slice(start)) ?? [""];
  const end = text.length - ending.length;
  return end > start ? { start, end } : null;
}

/** Dates, email addresses, amounts and numbers in words. In a template they are often a sample person's. */
export function findLikelySamples(text: string): { source: string; start: number; end: number }[] {
  const amount = new RegExp(`${CURRENCY}\\s*\\d[\\d,]*(?:\\.\\d+)?`, "giu");
  const kinds = { ...shapes, pay: amount };
  return Object.entries(kinds).flatMap(([source, shape]) =>
    [...text.matchAll(shape)]
      // "Sixty days" is a term, but "Eighteen Lakh Fifty Thousand" is an amount.
      .filter(([match]) => source !== "pay_in_words" || /lakh|lac|crore|million|thousand/i.test(match))
      .map(({ index, 0: match }) => ({ source, start: index, end: index + match.length })),
  );
}

/** Takes in a title such as "Mr." right before a name, because nobody told us the person's. */
export function withTitle(text: string, range: Range): Range {
  const [title] = new RegExp(`(?<![\\p{L}])${TITLE}$`, "iu").exec(text.slice(0, range.start)) ?? [""];
  return { start: range.start - title.length, end: range.end };
}

export function withoutTitle(name: string): string {
  return name.replace(new RegExp(`^${TITLE}`, "i"), "").trim();
}

export function endsWithCurrency(text: string): boolean {
  return new RegExp(`${CURRENCY}\\s*$`, "i").test(text);
}

export function hasCurrency(text: string): boolean {
  return new RegExp(CURRENCY, "i").test(text);
}
