import JSZip from "jszip";
import { readParagraphs } from "../letters/word-xml";
import { readBody } from "./word-body";
import { countingKey, findListPlace, firstNumber, readLists, type ListPlace, type WordLists } from "./word-lists";
import { defaultParagraphStyle, readStyles, valueOf, type WordStyles } from "./word-styles";

/** A policy's original Word file, split at its headings in the same way as the search does it. */
export type Outline = {
  styles: WordStyles;
  lists: WordLists;
  sections: OutlineSection[];
};

export type OutlineSection = {
  number: number;
  /** The headings that lead to it, such as "Time off > Sick leave". */
  title: string;
  /** The same without the document's own title, when there is more. */
  shortTitle: string;
  blocks: Block[];
};

/** A paragraph or a table, exactly as it is in the file. */
export type Block = { xml: string; lines: string[]; paragraphs: BlockParagraph[] };

/** What a paragraph gets from the file around it, in the order of the paragraphs in the block. */
type BlockParagraph = {
  styleId: string | null;
  list: (ListPlace & { key: string; /** What its number says in the policy. */ number: number }) | null;
};

/** Matches each paragraph. They are never inside each other, except in text boxes, which can't be copied. */
export const PARAGRAPH = /<w:p(?:\s[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g;

const BEFORE_FIRST_HEADING = "Before the first heading";

export async function readOutline(content: Uint8Array): Promise<Outline> {
  const zip = await JSZip.loadAsync(content);
  const read = async (name: string) => (await zip.file(name)?.async("string")) ?? "";
  const [xml, stylesXml, listsXml] = await Promise.all(
    ["word/document.xml", "word/styles.xml", "word/numbering.xml"].map(read),
  );
  const styles = readStyles(stylesXml);
  const lists = readLists(listsXml);
  const blocks = addNumbers(readBody(xml).blocks, styles, lists);
  return { styles, lists, sections: splitAtHeadings(blocks, styles) };
}

function addNumbers(blocks: string[], styles: WordStyles, lists: WordLists): Block[] {
  const next = new Map<string, number>();
  const standard = defaultParagraphStyle(styles);
  return blocks.map((xml) => ({
    xml,
    lines: readParagraphs(xml).map(({ text }) => text),
    paragraphs: (xml.match(PARAGRAPH) ?? []).map((paragraph) => {
      const styleId = valueOf(paragraph, "pStyle") ?? standard;
      const place = findListPlace(paragraph, styleId, styles, lists);
      if (!place) return { styleId, list: null };

      const key = countingKey(lists, place.listId);
      const number = next.get(key) ?? firstNumber(lists, place.listId);
      next.set(key, place.level === 0 ? number + 1 : number);
      return { styleId, list: { ...place, key, number } };
    }),
  }));
}

function splitAtHeadings(blocks: Block[], styles: WordStyles): OutlineSection[] {
  const sections: Omit<OutlineSection, "number">[] = [
    { title: BEFORE_FIRST_HEADING, shortTitle: BEFORE_FIRST_HEADING, blocks: [] },
  ];
  let path: { level: number; text: string }[] = [];
  for (const block of blocks) {
    const styleName = nameOfStyle(block, styles);
    const level = headingLevel(styleName);
    const text = block.lines.join(" ").replace(/\s+/g, " ").trim();
    if (/^(toc |table of figures$)/i.test(styleName)) continue;
    if (level === null) {
      sections[sections.length - 1].blocks.push(block);
    } else if (text) {
      path = [...path.filter((heading) => heading.level < level), { level, text }];
      const own = path.filter((heading) => heading.level > 0);
      sections.push({ title: join(path), shortTitle: join(own.length > 0 ? own : path), blocks: [] });
    }
  }
  return sections
    .map((section) => ({ ...section, blocks: withoutEmptyEnds(section.blocks) }))
    .filter((section) => section.blocks.length > 0)
    .map((section, index) => ({ number: index + 1, ...section }));
}

function join(headings: { text: string }[]): string {
  return headings.map(({ text }) => text).join(" > ");
}

function nameOfStyle({ xml, paragraphs }: Block, styles: WordStyles): string {
  const isParagraph = !xml.startsWith("<w:tbl");
  return (isParagraph && styles.get(paragraphs[0]?.styleId ?? "")?.name) || "";
}

/** The document's own title is above every heading. */
function headingLevel(styleName: string): number | null {
  if (/^title$/i.test(styleName)) return 0;
  const level = /^heading ([1-9])$/i.exec(styleName)?.[1];
  return level ? Math.min(Number(level), 6) : null;
}

function withoutEmptyEnds(blocks: Block[]): Block[] {
  const hasText = ({ lines }: Block) => lines.some((line) => line.trim());
  const first = blocks.findIndex(hasText);
  return first < 0 ? [] : blocks.slice(first, blocks.findLastIndex(hasText) + 1);
}
