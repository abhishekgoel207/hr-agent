import JSZip from "jszip";
import { readBody } from "../policies/word-body";
import { encode } from "../policies/xml";

const DOCUMENT = "word/document.xml";

/** Adds terms that the manager must approve at the end of a letter. Nothing else in it changes. */
export async function addExtraTerms(letter: Uint8Array<ArrayBuffer>, terms: string[]): Promise<Uint8Array<ArrayBuffer>> {
  if (terms.length === 0) return letter;
  const zip = await JSZip.loadAsync(letter);
  const xml = (await zip.file(DOCUMENT)?.async("string")) ?? "";
  const { end } = readBody(xml);
  const lines = [toParagraph("Additional terms", true), ...terms.map((term) => toParagraph(`• ${term}`, false))];
  zip.file(DOCUMENT, xml.slice(0, end) + lines.join("") + xml.slice(end));
  return new Uint8Array(await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
}

function toParagraph(text: string, isHeading: boolean): string {
  return `<w:p><w:pPr>${isHeading ? "<w:keepNext/>" : ""}<w:spacing w:before="${isHeading ? 240 : 60}" w:after="60"/></w:pPr><w:r>${isHeading ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${encode(text)}</w:t></w:r></w:p>`;
}
