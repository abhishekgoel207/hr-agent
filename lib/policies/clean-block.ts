/** Things that can't be copied without changing or losing something the reader sees. */
const CANT_COPY: [RegExp, string][] = [
  [/<w:(?:ins|del|moveFrom|moveTo)\s/, "tracked changes"],
  [/<w:(?:drawing|pict|object)\b|<mc:AlternateContent\b/, "a picture, drawing or text box"],
  [/<w:(?:footnoteReference|endnoteReference)\b/, "a footnote"],
  [/<m:oMath/, "a formula"],
  [/<w:altChunk\b/, "another file inside it"],
];

export function whyNotCopied(xml: string): string | null {
  return CANT_COPY.find(([pattern]) => pattern.test(xml))?.[1] ?? null;
}

/** Marks that nobody sees and that would point to something in the other file. */
const INVISIBLE =
  /<w:(?:bookmarkStart|bookmarkEnd|proofErr|permStart|permEnd|commentRangeStart|commentRangeEnd|commentReference|lastRenderedPageBreak|fldChar)\b[^>]*?(?:\/>|>[\s\S]*?<\/w:fldChar>)|<w:instrText\b[^>]*>[^<]*<\/w:instrText>|<w:(sectPr|pPrChange|rPrChange|tblPrChange|trPrChange|tcPrChange|sdtPr|sdtEndPr|smartTagPr|customXmlPr)\b[^>]*?(?:\/>|>[\s\S]*?<\/w:\1>)/g;

/** Wrappers whose text stays. */
const WRAPPERS = /<\/?w:(?:hyperlink|smartTag|sdt|sdtContent|customXml|fldSimple)\b[^>]*>/g;

/**
 * Leaves only what every Word file understands. The words, the formatting, the
 * lists and the tables stay as they are.
 */
export function cleanBlock(xml: string): string {
  return withoutOtherNames(xml.replace(INVISIBLE, "").replace(WRAPPERS, ""));
}

/** Newer kinds of Word markup, which the letter's file may not know. */
export function withoutOtherNames(xml: string): string {
  return xml
    .replace(/<(?!w:)([\w.-]+:[\w.-]+)\b[^>]*?\/>/g, "")
    .replace(/<(?!w:)([\w.-]+:[\w.-]+)\b[^>]*>[\s\S]*?<\/\1>/g, "")
    .replace(/\s(?!w:|xml:|xmlns:)[\w.-]+:[\w.-]+="[^"]*"/g, "")
    .replace(/\sxmlns:[\w.-]+="[^"]*"/g, "");
}
