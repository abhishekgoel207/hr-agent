import JSZip from "jszip";
import { editParagraphs, readParagraphs, withoutText, type Edit, type XmlParagraph } from "./word-xml";

/** The parts of a Word file whose text ends up in the letter, in reading order. */
const PART_NAMES: [RegExp, string][] = [
  [/^word\/header\d*\.xml$/, "header"],
  [/^word\/document\.xml$/, ""],
  [/^word\/footer\d*\.xml$/, "footer"],
  [/^word\/footnotes\.xml$/, "footnote"],
  [/^word\/endnotes\.xml$/, "endnote"],
];

type Part = { name: string; place: string; xml: string; paragraphs: XmlParagraph[] };

/** One paragraph, numbered through the whole file. */
export type Paragraph = {
  number: number;
  place: string;
  text: string;
  /** A second copy that Word keeps of a text box. It always gets the same values. */
  isCopy: boolean;
};

/** The text of a Word file, open for reading and filling. */
export type WordLetter = {
  zip: JSZip;
  parts: Part[];
  paragraphs: Paragraph[];
};

export type ParagraphEdit = Edit & { paragraph: number };

export async function openLetter(content: Uint8Array): Promise<WordLetter> {
  const zip = await JSZip.loadAsync(content);
  const parts: Part[] = [];
  for (const [pattern, place] of PART_NAMES) {
    for (const file of zip.file(pattern)) {
      const xml = await file.async("string");
      parts.push({ name: file.name, place, xml, paragraphs: readParagraphs(xml) });
    }
  }
  return { zip, parts, paragraphs: listParagraphs(parts) };
}

function listParagraphs(parts: Part[]): Paragraph[] {
  return parts
    .flatMap(({ place, paragraphs }) =>
      paragraphs.map(({ text, cell, isCopy }) => ({
        ...{ text, isCopy },
        place: [place, cell].filter(Boolean).join(", "),
      })),
    )
    .map((paragraph, index) => ({ number: index + 1, ...paragraph }));
}

/** Things in the file that the text alone doesn't show. */
export function findHiddenContent({ zip, parts }: WordLetter) {
  const xml = parts.map((part) => part.xml).join("");
  return {
    hasTrackedChanges: /<w:(ins|del|moveFrom|moveTo)\s/.test(xml),
    hasComments: zip.file("word/comments.xml") !== null && xml.includes("<w:commentReference"),
    hasHighlights: /<w:highlight\s[^>]*w:val="(?!none)/.test(xml),
  };
}

/** The text as the LLM reads it: one numbered line for each paragraph that has text or could need some. */
export function describeText({ paragraphs }: WordLetter): string {
  return describeParagraphs(paragraphs);
}

export function describeParagraphs(paragraphs: Paragraph[]): string {
  return paragraphs
    .filter(({ text, place, isCopy }) => !isCopy && (text.trim() || place.includes("table")))
    .map(({ number, place, text }) => `[${number}]${place && ` (${place})`} ${text.trim() ? text : "(empty)"}`)
    .join("\n");
}

/**
 * Puts values into the letter, then opens the result again and proves that
 * nothing else changed. Stops if anything did.
 */
export async function fillLetter(
  content: Uint8Array,
  edits: ParagraphEdit[],
): Promise<Uint8Array<ArrayBuffer>> {
  const letter = await openLetter(content);
  const all = withCopies(letter, edits);
  let first = 1;
  for (const { name, xml, paragraphs } of letter.parts) {
    const changes = paragraphs
      .map((paragraph, index) => ({
        paragraph,
        edits: all.filter((edit) => edit.paragraph === first + index),
      }))
      .filter(({ edits }) => edits.length > 0);
    first += paragraphs.length;
    if (changes.length > 0) letter.zip.file(name, editParagraphs(xml, changes));
  }
  await updateMailLinks(letter, all);

  const filled = await letter.zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  await checkOnlyEditsChanged(content, filled, all);
  return new Uint8Array(filled);
}

/** Gives the hidden second copy of a text box the same values. */
function withCopies({ paragraphs }: WordLetter, edits: ParagraphEdit[]): ParagraphEdit[] {
  const copies = paragraphs.flatMap(({ number, text, isCopy }) => {
    if (!isCopy || !text) return [];
    const original = edits.find((edit) => paragraphs[edit.paragraph - 1].text === text);
    return edits
      .filter((edit) => edit.paragraph === original?.paragraph)
      .map((edit) => ({ ...edit, paragraph: number }));
  });
  return [...edits, ...copies];
}

/** An email address can also be a link, which would still lead to the old address. */
async function updateMailLinks({ zip, paragraphs }: WordLetter, edits: ParagraphEdit[]) {
  for (const { paragraph, start, end, value } of edits) {
    const old = paragraphs[paragraph - 1].text.slice(start, end).trim();
    if (!old.includes("@") || !value.includes("@")) continue;
    for (const file of zip.file(/^word\/_rels\/.+\.rels$/)) {
      const links = await file.async("string");
      zip.file(file.name, links.replaceAll(`"mailto:${old}`, `"mailto:${value}`));
    }
  }
}

async function checkOnlyEditsChanged(before: Uint8Array, after: Uint8Array, edits: ParagraphEdit[]) {
  const [old, filled] = await Promise.all([openLetter(before), openLetter(after)]);
  const isRight =
    old.paragraphs.length === filled.paragraphs.length &&
    old.paragraphs.every(
      ({ number, text }, index) =>
        filled.paragraphs[index].text ===
        applyEdits(text, edits.filter(({ paragraph }) => paragraph === number)),
    ) &&
    old.parts.every(({ xml }, index) => withoutText(xml) === withoutText(filled.parts[index].xml));
  if (!isRight) throw new Error("Something outside the plan changed.");
}

/** What a paragraph should say after its edits. */
export function applyEdits(text: string, edits: Edit[]): string {
  return [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((result, { start, end, value }) => result.slice(0, start) + value + result.slice(end), text);
}
