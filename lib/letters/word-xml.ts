/**
 * Reads the text of one part of a Word file, and changes only that text. Every
 * piece of text keeps its exact place in the file, so all formatting stays.
 */

/** A stretch of text, or a mark such as a tab. Places count from the start of the part. */
type Piece = {
  from: number;
  to: number;
  text: string;
  isMark: boolean;
};

export type XmlParagraph = {
  pieces: Piece[];
  text: string;
  /** Such as "table row 2, cell 1", or empty outside a table. */
  cell: string;
  /** Word keeps a second copy of a text box for old programs. */
  isCopy: boolean;
  /** Where new text goes when the paragraph has none. */
  end: number;
  isSelfClosed: boolean;
};

/** Text to replace in one paragraph. When start and end are equal, the value is added there. */
export type Edit = { start: number; end: number; value: string };

const TOKEN =
  /<w:p(?:\s[^>]*?)?(\/?)>|<\/w:p>|<w:t(?:\s[^>]*?)?(?:\/>|>([^<]*)<\/w:t>)|<w:tab\/>|<w:(?:br|cr)(?:\s[^>]*?)?\/>|<w:(noBreakHyphen|softHyphen)\/>|<w:r(?:\s[^>]*)?>|<w:u\s[^>]*?w:val="(\w+)"[^>]*>|<(\/?)mc:Fallback>|<(\/?)w:(tbl|tr|tc)(?:\s[^>]*)?>/g;

/** A blank made of underlined spaces or tabs is shown as a line of this length. */
const BLANK = "__________";

export function readParagraphs(xml: string): XmlParagraph[] {
  const done: XmlParagraph[] = [];
  const open: XmlParagraph[] = [];
  const tables: { row: number; cell: number }[] = [];
  let copyDepth = 0;
  let isUnderlined = false;

  const add = (match: RegExpExecArray, text: string, isMark: boolean) => {
    const from = match.index;
    const isBlank = isUnderlined && /^(\t|\s{3,})$/.test(text);
    open.at(-1)?.pieces.push({
      ...{ from, to: from + match[0].length, isMark },
      text: isBlank ? BLANK : text,
    });
  };

  for (const match of xml.matchAll(TOKEN)) {
    const [token, selfClosed, words, , underline, fallbackEnd, tableEnd, tablePart] = match;
    if (token.startsWith("<w:p")) {
      const table = tables.at(-1);
      const paragraph: XmlParagraph = {
        ...{ pieces: [], text: "", isCopy: copyDepth > 0 },
        cell: table ? `table row ${table.row}, cell ${table.cell}` : "",
        end: match.index + token.length,
        isSelfClosed: selfClosed === "/",
      };
      done.push(paragraph);
      if (selfClosed !== "/") open.push(paragraph);
    } else if (token === "</w:p>") {
      const paragraph = open.pop();
      if (paragraph) paragraph.end = match.index;
    } else if (token.startsWith("<w:t>") || token.startsWith("<w:t ") || token === "<w:t/>") {
      add(match, decode(words ?? ""), false);
    } else if (token === "<w:tab/>") {
      add(match, "\t", true);
    } else if (/^<w:(br|cr)/.test(token)) {
      add(match, "\n", true);
    } else if (token.includes("Hyphen")) {
      add(match, token.includes("soft") ? "" : "-", true);
    } else if (token.startsWith("<w:r")) {
      isUnderlined = false;
    } else if (token.startsWith("<w:u ")) {
      isUnderlined = underline !== "none";
    } else if (token.includes("mc:Fallback")) {
      copyDepth += fallbackEnd ? -1 : 1;
    } else if (tablePart) {
      trackTable(tables, tablePart, tableEnd === "/");
    }
  }
  for (const paragraph of done) {
    paragraph.text = paragraph.pieces.map(({ text }) => text).join("");
  }
  return done;
}

function trackTable(tables: { row: number; cell: number }[], part: string, isEnd: boolean) {
  const table = tables.at(-1);
  if (part === "tbl") {
    if (isEnd) tables.pop();
    else tables.push({ row: 0, cell: 0 });
  } else if (table && !isEnd) {
    if (part === "tr") Object.assign(table, { row: table.row + 1, cell: 0 });
    else table.cell += 1;
  }
}

/** Changes the text at the given places. Everything else comes back exactly as it was. */
export function editParagraphs(
  xml: string,
  changes: { paragraph: XmlParagraph; edits: Edit[] }[],
): string {
  const replacements = changes.flatMap(({ paragraph, edits }) =>
    paragraph.text ? replacePieces(xml, paragraph, edits) : fillEmpty(paragraph, edits),
  );
  // From the end to the start, so that earlier places stay right.
  return replacements
    .sort((a, b) => b.from - a.from)
    .reduce((result, { from, to, xml: piece }) => result.slice(0, from) + piece + result.slice(to), xml);
}

type Replacement = { from: number; to: number; xml: string };

function fillEmpty({ end, isSelfClosed }: XmlParagraph, edits: Edit[]): Replacement[] {
  const run = `<w:r>${toXml(edits.map(({ value }) => value).join(""))}</w:r>`;
  return isSelfClosed
    ? [{ from: end - 2, to: end, xml: `>${run}</w:p>` }]
    : [{ from: end, to: end, xml: run }];
}

/** Works out the new text of each piece that an edit touches. */
function replacePieces(xml: string, { pieces }: XmlParagraph, edits: Edit[]): Replacement[] {
  let start = 0;
  const placed = pieces.map((piece) => {
    const place = { piece, start, end: start + piece.text.length };
    start = place.end;
    return place;
  });
  // The value takes the formatting of the piece that holds most of the old text.
  const targets = edits.map((edit) => {
    const size = ({ start, end }: { start: number; end: number }) =>
      edit.start === edit.end
        ? Number(start < edit.start && edit.start <= end)
        : Math.min(end, edit.end) - Math.max(start, edit.start);
    return placed.reduce((best, place) => (size(place) > size(best) ? place : best), placed[0]);
  });

  return placed.flatMap((place) => {
    const { piece, start, end } = place;
    const mine = edits
      .map((edit, index) => ({ ...edit, isTarget: targets[index] === place }))
      .filter((edit) => edit.isTarget || (edit.start < end && edit.end > start))
      .sort((a, b) => a.start - b.start);
    if (mine.length === 0) return [];

    let text = "";
    let position = start;
    let isRemoved = false;
    for (const edit of mine) {
      text += piece.text.slice(position - start, Math.max(position, Math.min(edit.start, end)) - start);
      if (edit.isTarget) text += edit.value;
      if (edit.start < end && edit.end > start) isRemoved = true;
      position = Math.max(position, Math.min(edit.end, end));
    }
    if (!piece.isMark) {
      return [{ from: piece.from, to: piece.to, xml: toXml(text + piece.text.slice(position - start)) }];
    }
    // A mark such as a tab is replaced as a whole, or kept with the value after it.
    const value = mine.filter(({ isTarget }) => isTarget).map(({ value }) => value).join("");
    const kept = isRemoved ? "" : xml.slice(piece.from, piece.to);
    return [{ from: piece.from, to: piece.to, xml: kept + (value && toXml(value)) }];
  });
}

/** The part without any of its text. Two versions of a letter must have the same one. */
export function withoutText(xml: string): string {
  return xml
    .replace(/<w:t(?:\s[^>]*?)?(?:\/>|>[^<]*<\/w:t>)|<w:tab\/>|<w:(?:br|cr)(?:\s[^>]*?)?\/>|<w:(?:noBreak|soft)Hyphen\/>/g, "")
    .replace(/<w:p((?:\s[^>]*?)?)\/>/g, "<w:p$1></w:p>")
    .replaceAll("<w:r></w:r>", "");
}

function toXml(text: string): string {
  return `<w:t xml:space="preserve">${encode(text)}</w:t>`;
}

function encode(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function decode(xml: string): string {
  const names: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
  return xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, number, name) => {
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    if (number) return String.fromCodePoint(Number(number));
    return names[name] ?? whole;
  });
}
