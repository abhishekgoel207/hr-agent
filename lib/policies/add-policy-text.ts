import JSZip from "jszip";
import { readParagraphs } from "../letters/word-xml";
import { copySections } from "./copy-sections";
import type { Outline, OutlineSection } from "./outline";
import { readBody } from "./word-body";
import { addPart, insertBefore, insertBeforeFirst, nextNumber } from "./word-parts";
import { encode } from "./xml";

/** The sections of one policy that go into a letter. */
export type PolicyText = { title: string; outline: Outline; sections: OutlineSection[] };

const HEADING = "Company policies";
const DOCUMENT = "word/document.xml";
const STYLES = "word/styles.xml";
const LISTS = "word/numbering.xml";
/** The parts that change. Every other part of the letter must stay exactly the same. */
const CHANGED = [DOCUMENT, STYLES, LISTS, "word/_rels/document.xml.rels", "[Content_Types].xml"];

/**
 * Adds policy sections at the end of a finished letter, then opens the result
 * again and proves that they are the only thing that was added.
 */
export async function addPolicyText(
  letter: Uint8Array<ArrayBuffer>,
  policies: PolicyText[],
): Promise<Uint8Array<ArrayBuffer>> {
  if (policies.length === 0) return letter;
  const zip = await JSZip.loadAsync(letter);
  const read = async (name: string) => (await zip.file(name)?.async("string")) ?? "";
  await addPart(zip, "styles");
  await addPart(zip, "numbering");
  let [styles, lists] = await Promise.all([read(STYLES), read(LISTS)]);
  const nextLook = nextNumber(lists, "w:abstractNumId");
  const nextList = nextNumber(lists, "w:numId");

  const text = [toHeading(HEADING, { size: 28, isNewPage: true })];
  policies.forEach(({ title, outline, sections }, index) => {
    const copy = copySections(outline, sections, { prefix: `Policy${index + 1}`, nextLook, nextList });
    styles = insertBefore(styles, "</w:styles>", copy.styles);
    // Word wants every look before the first list.
    lists = insertBeforeFirst(lists, /<w:num\s|<w:numIdMacAtCleanup\b|<\/w:numbering>/, copy.looks);
    lists = insertBeforeFirst(lists, /<w:numIdMacAtCleanup\b|<\/w:numbering>/, copy.lists);
    copy.sections.forEach((xml, number) =>
      text.push(toHeading(nameSection(title, sections[number]), { size: 24, isNewPage: false }), xml),
    );
  });

  const document = await read(DOCUMENT);
  const { end } = readBody(document);
  zip.file(DOCUMENT, document.slice(0, end) + text.join("") + document.slice(end));
  zip.file(STYLES, styles);
  zip.file(LISTS, lists);
  const result = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  await checkOnlyPoliciesAdded(letter, result, policies);
  return new Uint8Array(result);
}

/** Such as "Leave policy: Sick leave". */
function nameSection(title: string, section: OutlineSection): string {
  return `${title}: ${section.shortTitle}`;
}

function toHeading(text: string, { size, isNewPage }: { size: number; isNewPage: boolean }): string {
  return `<w:p><w:pPr><w:keepNext/>${isNewPage ? "<w:pageBreakBefore/>" : ""}<w:spacing w:before="240" w:after="120"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${encode(text)}</w:t></w:r></w:p>`;
}

async function checkOnlyPoliciesAdded(before: Uint8Array, after: Uint8Array, policies: PolicyText[]) {
  const [old, made] = await Promise.all([JSZip.loadAsync(before), JSZip.loadAsync(after)]);
  const [oldText, newText] = await Promise.all(
    [old, made].map(async (zip) => (await zip.file(DOCUMENT)?.async("string")) ?? ""),
  );
  const { end } = readBody(oldText);
  const rest = oldText.length - end;
  const added = newText.slice(end, newText.length - rest);
  // The policy's own words, read from its original file and not from the copy.
  const expected = [
    HEADING,
    ...policies.flatMap(({ title, sections }) =>
      sections.flatMap((section) => [nameSection(title, section), ...section.blocks.flatMap(({ lines }) => lines)]),
    ),
  ];
  const lines = readParagraphs(added).map(({ text }) => text);
  const isRight =
    newText.slice(0, end) === oldText.slice(0, end) &&
    newText.slice(newText.length - rest) === oldText.slice(end) &&
    lines.length === expected.length &&
    lines.every((line, index) => line === expected[index]) &&
    (await areOtherPartsSame(old, made));
  if (!isRight) throw new Error("Something other than the policy text changed.");
}

async function areOtherPartsSame(old: JSZip, made: JSZip): Promise<boolean> {
  const names = Object.keys(old.files).filter((name) => !old.files[name].dir && !CHANGED.includes(name));
  const same = await Promise.all(
    names.map(async (name) => (await old.file(name)?.async("base64")) === (await made.file(name)?.async("base64"))),
  );
  return same.every(Boolean);
}
