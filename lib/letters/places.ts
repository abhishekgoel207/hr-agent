import { findBlanks, isBlank } from "./blanks";
import { nameSources } from "./sources";
import { findLikelySamples, tighten, withoutTitle, withTitle } from "./tighten";
import type { Paragraph } from "./word-letter";

/** One place in a template that a letter must fill in, or leave on purpose. */
export type Place = {
  paragraph: number;
  start: number;
  end: number;
  /** A record detail, "ask" for the manager, "leave" to keep it, or "unknown". */
  source: string;
  /** What belongs here, in a few words. */
  detail: string;
};

/** What the LLM says about a place, before our code has checked it. */
export type FoundPlace = {
  paragraph: number;
  text: string;
  source: string;
  detail: string;
  isLabel?: boolean;
};

/** Finds each place exactly in the text, and only the part of it that is a blank or a sample detail. */
export function locatePlaces(found: FoundPlace[], paragraphs: Paragraph[]): Place[] {
  const places: Place[] = [];
  for (const one of found) {
    const paragraph = paragraphs[one.paragraph - 1];
    if (!paragraph || paragraph.isCopy) continue;
    const range = findRange(one, paragraph.text, places.filter((place) => place.paragraph === one.paragraph));
    if (!range || isFixedWord(one, paragraph.text.slice(range.start, range.end))) continue;
    places.push({ ...range, paragraph: one.paragraph, source: one.source, detail: one.detail.trim() });
  }
  return places.filter((place) => !isSpareLabel(place, places, paragraphs));
}

/** Words such as "per annum" or "full-time" already fit, because the template is for this employment type. */
function isFixedWord({ source }: FoundPlace, text: string): boolean {
  return ["pay_period", "employment_type"].includes(source) && text.trim() !== "" && !isBlank(text);
}

/** A label needs no value after it when the empty cell next to it gets one, or when it only marks a signature. */
function isSpareLabel({ paragraph, start, end, source }: Place, places: Place[], paragraphs: Paragraph[]) {
  const { text, place: spot } = paragraphs[paragraph - 1];
  if (start !== end || !text.trim()) return false;
  const next = paragraphs[paragraph];
  return source === "leave" || (spot.includes("table") && next?.place.includes("table") && !next.text.trim() && places.some((other) => other.paragraph === paragraph + 1));
}

function findRange({ text, source, isLabel }: FoundPlace, whole: string, taken: Place[]) {
  if (!whole.trim()) return taken.length === 0 ? { start: 0, end: whole.length } : null;
  if (!text.trim()) return null;

  for (const { index, 0: match } of whole.matchAll(toPattern(text))) {
    const end = index + match.length;
    if (isLabel && !isBlank(match)) {
      if (!taken.some((place) => place.start === end)) return { start: end, end };
      continue;
    }
    const inside = tighten(match, source);
    if (!inside) continue;
    const range = { start: index + inside.start, end: index + inside.end };
    const exact = isName(source) ? withTitle(whole, range) : range;
    if (!taken.some((place) => overlaps(place, exact))) return exact;
  }
  return null;
}

/** Counting underscores or telling curved quotes from straight ones is hard for an LLM, so neither counts. */
function toPattern(text: string): RegExp {
  const pattern = text
    .trim()
    .split(/(_{2,}|\.{3,}|…+|\s+)/)
    .map((piece) => {
      if (/^_{2,}$/.test(piece)) return "(?<!_)_{2,}";
      if (/^(\.{3,}|…+)$/.test(piece)) return "(?<![.…])[.…]+";
      if (/^\s+$/.test(piece)) return "\\s+";
      return escape(piece)
        .replace(/['‘’]/g, "['‘’]")
        .replace(/["“”]/g, '["“”]')
        .replace(/[-‐‑–—]/g, "[-‐‑–—]");
    })
    .join("");
  return new RegExp(pattern, "gu");
}

/**
 * Adds every other place that repeats a sample detail, in any part of the
 * letter. A sample person's first or last name on its own counts too.
 */
export function addRepeats(places: Place[], paragraphs: Paragraph[]): Place[] {
  const all = [...places];
  for (const sample of listSamples(places, paragraphs)) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escape(sample.text).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "giu");
    for (const { number, text, isCopy } of paragraphs) {
      if (isCopy) continue;
      for (const { index, 0: match } of text.matchAll(pattern)) {
        const range = { start: index, end: index + match.length };
        const exact = isName(sample.source) ? withTitle(text, range) : range;
        const isTaken = all.some((place) => place.paragraph === number && overlaps(place, exact));
        // A lower-case match, such as "grace" in "grace period", is an ordinary word.
        if (isTaken || (isName(sample.source) && !/^\p{Lu}/u.test(match))) continue;
        const hasTitle = exact.start < range.start;
        all.push({
          ...exact,
          paragraph: number,
          source: hasTitle ? "candidate_name" : sample.source,
          detail: sample.detail,
        });
      }
    }
  }
  return all.sort((a, b) => a.paragraph - b.paragraph || a.start - b.start);
}

type Sample = { text: string; source: string; detail: string };

/** The longest first, so that a full name is found before a first name. */
function listSamples(places: Place[], paragraphs: Paragraph[]): Sample[] {
  const samples = places.flatMap(({ paragraph, start, end, source, detail }): Sample[] => {
    const text = paragraphs[paragraph - 1].text.slice(start, end).trim();
    if (["leave", "unknown"].includes(source) || text.length < 3 || isBlank(text)) return [];
    if (source !== "candidate_name") return isWorthSearching(text, source) ? [{ text, source, detail }] : [];

    const name = withoutTitle(text);
    const words = name.split(/\s+/);
    if (words.length < 2) return [{ text: name, source, detail }];
    return [
      { text: name, source, detail },
      { text: words[0], source: "first_name", detail: "First name" },
      { text: words[words.length - 1], source: "last_name", detail: "Last name" },
    ].filter((sample) => sample.text.length >= 3);
  });
  return samples.sort((a, b) => b.text.length - a.text.length);
}

/** A single everyday word, such as "Consultant", may be part of the wording elsewhere. */
function isWorthSearching(text: string, source: string): boolean {
  if (isName(source) || source === "email") return true;
  if (/^(start_date|accept_by_date|letter_date|pay)$/.test(source)) return /\d.*\d.*\d/.test(text);
  return ["designation", "ask"].includes(source) && /^\p{Lu}\S*\s+\S/u.test(text);
}

/** Adds an amount written in words next to a sample amount, which is easy to overlook. */
export function addAmountsInWords(places: Place[], paragraphs: Paragraph[]): Place[] {
  const added = places
    .filter(({ source }) => source === "pay")
    .flatMap(({ paragraph }) =>
      findLikelySamples(paragraphs[paragraph - 1].text)
        .filter(({ source }) => source === "pay_in_words")
        .map((sample) => ({ ...sample, paragraph, detail: "Pay in words" })),
    )
    .filter((sample, index, all) =>
      ![...places, ...all.slice(0, index)].some((place) => place.paragraph === sample.paragraph && overlaps(place, sample)),
    );
  return [...places, ...added];
}

/** Lines with a date, an address or an amount that nobody has said anything about yet. */
export function findUnclearLines(places: Place[], paragraphs: Paragraph[]): Set<number> {
  const lines = paragraphs.filter(
    ({ number, text, isCopy }) =>
      !isCopy &&
      findLikelySamples(text).some(
        (sample) => !places.some((place) => place.paragraph === number && overlaps(place, sample)),
      ),
  );
  return new Set(lines.map(({ number }) => number));
}

/** Blanks that no place covers yet. */
export function findForgottenBlanks(places: Place[], paragraphs: Paragraph[]): Place[] {
  return paragraphs.flatMap(({ number, text, isCopy }) =>
    isCopy
      ? []
      : findBlanks(text)
          .filter((blank) => !places.some((place) => place.paragraph === number && overlaps(place, blank)))
          .map((blank) => ({ ...blank, paragraph: number, source: "unknown", detail: "Not clear" })),
  );
}

function overlaps(one: { start: number; end: number }, other: { start: number; end: number }): boolean {
  return one.start < other.end && other.start < one.end;
}

function isName(source: string): boolean {
  return (nameSources as readonly string[]).includes(source);
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
