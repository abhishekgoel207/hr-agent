import { cleanBlock, withoutOtherNames } from "./clean-block";
import { PARAGRAPH, type Block, type Outline, type OutlineSection } from "./outline";
import { listUsedStyles, type WordStyle } from "./word-styles";

/** What a letter's Word file needs to show some sections as the policy does. */
export type Copy = {
  /** The XML of each section, in the order asked for. */
  sections: string[];
  styles: string;
  looks: string;
  lists: string;
};

export type Ids = { prefix: string; nextLook: () => number; nextList: () => number };

/** Copies sections with their own styles and lists, under names that the letter doesn't use yet. */
export function copySections({ styles, lists }: Outline, chosen: OutlineSection[], ids: Ids): Copy {
  const styleName = (id: string) => `${ids.prefix}${id}`;
  const newLooks = new Map<string, { id: number; xml: string }>();
  const newLists: string[] = [];
  const running = new Map<string, { id: number; next: number }>();

  /** Goes on with the same list, or starts one at the number that the policy shows. */
  function placeInList({ key, listId, level, number }: NonNullable<Block["paragraphs"][number]["list"]>): string {
    const lookId = lists.lists.get(listId)?.lookId ?? "";
    let list = running.get(key);
    if (!list || list.next !== number) {
      const look = newLooks.get(lookId) ?? { id: ids.nextLook(), xml: lists.looks.get(lookId) ?? "" };
      newLooks.set(lookId, look);
      list = { id: ids.nextList(), next: number };
      newLists.push(toList(list.id, look.id, number, lists.lists.get(listId)?.xml ?? ""));
    }
    running.set(key, { id: list.id, next: level === 0 ? number + 1 : number });
    return `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${list.id}"/></w:numPr>`;
  }

  function copyBlock({ xml, paragraphs }: Block): string {
    let index = 0;
    const now = xml.replace(/<w:pPrChange\b[\s\S]*?<\/w:pPrChange>/g, "");
    const placed = now.replace(PARAGRAPH, (paragraph) => {
      const { styleId, list } = paragraphs[index++];
      return setPlace(paragraph, styleId, list ? placeInList(list) : "");
    });
    return cleanBlock(placed);
  }

  const copied = chosen.map(({ blocks }) => blocks.map(copyBlock).join(""));
  const used = listUsedStyles(styles, copied.join(""));
  return {
    sections: copied.map((xml) => renameStyles(xml, styleName)),
    styles: used.map((style) => copyStyle(style, ids.prefix)).join(""),
    looks: [...newLooks.values()].map(({ id, xml }) => copyLook(xml, id)).join(""),
    lists: newLists.join(""),
  };
}

/** Writes a paragraph's style and list on the paragraph itself. Word wants these settings in a fixed order. */
function setPlace(paragraph: string, styleId: string | null, list: string): string {
  const [whole, inside] = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(paragraph) ?? ["", ""];
  const other = inside
    .replace(/<w:pStyle\b[^>]*\/>/, "")
    .replace(/<w:numPr>[\s\S]*?<\/w:numPr>|<w:numPr\/>/, "");
  const [first] = /^(?:<w:(?:keepNext|keepLines|pageBreakBefore|widowControl)\b[^>]*\/>|<w:framePr\b[^>]*\/>)*/.exec(other) ?? [""];
  const style = styleId ? `<w:pStyle w:val="${styleId}"/>` : "";
  const settings = `<w:pPr>${style}${first}${list}${other.slice(first.length)}</w:pPr>`;
  if (whole) return paragraph.replace(whole, () => settings);

  const [tag] = /^<w:p(?:\s[^>]*)?>/.exec(paragraph) ?? [""];
  return tag.endsWith("/>")
    ? `${tag.slice(0, -2)}>${settings}</w:p>`
    : tag + settings + paragraph.slice(tag.length);
}

function renameStyles(xml: string, rename: (id: string) => string): string {
  return xml.replace(
    /(<w:(?:pStyle|rStyle|tblStyle|basedOn)\s[^>]*?w:val=")([^"]*)"/g,
    (_, before: string, id: string) => `${before}${rename(id)}"`,
  );
}

function copyStyle({ xml, id, name, type }: WordStyle, prefix: string): string {
  const own = withoutOtherNames(xml)
    // Lists are set on each paragraph, and links to other styles would lead nowhere.
    .replace(/<w:numPr>[\s\S]*?<\/w:numPr>|<w:(?:link|next|aliases|qFormat)\b[^>]*\/>/g, "")
    .replace(/^<w:style\s[^>]*>/, () => `<w:style w:type="${type}" w:customStyle="1" w:styleId="${prefix}${id}">`)
    .replace(/<w:name\s[^>]*\/>/, () => `<w:name w:val="${prefix}${name}"/>`);
  return renameStyles(own, (parent) => `${prefix}${parent}`);
}

function copyLook(xml: string, id: number): string {
  return withoutOtherNames(xml)
    .replace(/(<w:abstractNum\s[^>]*?w:abstractNumId=")[^"]*"/, (_, before: string) => `${before}${id}"`)
    // Word joins lists that share these, and the rest points to things that stay behind.
    .replace(/<w:(?:nsid|tmpl|name|styleLink|numStyleLink|pStyle|lvlPicBulletId)\b[^>]*\/>/g, "");
}

function toList(id: number, lookId: number, start: number, original: string): string {
  const overrides = [...original.matchAll(/<w:lvlOverride\s[^>]*?w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvlOverride>/g)];
  const own = /<w:lvl\s[\s\S]*?<\/w:lvl>/.exec(overrides.find(([, level]) => level === "0")?.[2] ?? "")?.[0] ?? "";
  const others = overrides.filter(([, level]) => level !== "0").map(([xml]) => xml);
  return `<w:num w:numId="${id}"><w:abstractNumId w:val="${lookId}"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="${start}"/>${withoutOtherNames(own)}</w:lvlOverride>${withoutOtherNames(others.join(""))}</w:num>`;
}
