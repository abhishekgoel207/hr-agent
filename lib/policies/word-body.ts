/** Splits the body of a Word document into its paragraphs and tables, without changing any of them. */

const TAG = /<(\/?)([\w.-]+(?::[\w.-]+)?)(?:\s(?:[^>"']|"[^"]*"|'[^']*')*?)?(\/?)>/g;

export type WordBody = {
  /** Where the body's last paragraph or table ends. New text goes here. */
  end: number;
  /** The XML of each paragraph and table, in order. */
  blocks: string[];
};

export function readBody(xml: string): WordBody {
  const start = /<w:body(?:\s[^>]*)?>/.exec(xml);
  const close = xml.lastIndexOf("</w:body>");
  if (!start || close < 0) throw new Error("This Word file has no body.");

  const from = start.index + start[0].length;
  const elements = listElements(xml.slice(from, close));
  const settings = elements.findLast(({ name }) => name === "w:sectPr");
  return {
    end: from + (settings ? settings.from : close - from),
    blocks: elements.flatMap(toBlocks),
  };
}

type Element = { name: string; xml: string; from: number };

/** The elements directly inside some XML. */
function listElements(xml: string): Element[] {
  const elements: Element[] = [];
  let depth = 0;
  let from = 0;
  for (const { index, 0: tag, 1: isEnd, 2: name, 3: isEmpty } of xml.matchAll(TAG)) {
    if (!isEnd && depth === 0) from = index;
    if (!isEmpty) depth += isEnd ? -1 : 1;
    if (depth === 0) elements.push({ name, from, xml: xml.slice(from, index + tag.length) });
  }
  return elements;
}

/** A form field around paragraphs isn't text itself, so only what is inside counts. */
function toBlocks({ name, xml }: Element): string[] {
  if (name === "w:p" || name === "w:tbl") return [xml];
  if (name === "w:sdt" || name === "w:customXml" || name === "w:sdtContent") {
    const inside = xml.slice(xml.indexOf(">") + 1, xml.lastIndexOf("</"));
    return listElements(inside).flatMap(toBlocks);
  }
  return [];
}
