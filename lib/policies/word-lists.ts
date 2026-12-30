import { listParents, valueOf, type WordStyles } from "./word-styles";
import { attribute } from "./xml";

/** The numbered and bulleted lists that a Word file defines. */
export type WordLists = {
  /** The look of a list, by ID. */
  looks: Map<string, string>;
  lists: Map<string, { lookId: string; xml: string }>;
};

/** Which list a paragraph belongs to, and how deep it is in it. */
export type ListPlace = { listId: string; level: number };

export function readLists(xml: string): WordLists {
  const looks = new Map<string, string>();
  for (const [look, tag] of xml.matchAll(/(<w:abstractNum\s[^>]*>)[\s\S]*?<\/w:abstractNum>/g)) {
    looks.set(attribute(tag, "w:abstractNumId") ?? "", look);
  }
  const lists: WordLists["lists"] = new Map();
  for (const [list, tag] of xml.matchAll(/(<w:num\s[^>]*>)[\s\S]*?<\/w:num>/g)) {
    lists.set(attribute(tag, "w:numId") ?? "", { lookId: findLook(looks, valueOf(list, "abstractNumId")), xml: list });
  }
  return { looks, lists };
}

/** A look can point to a list style. The look that defines the style is then the real one. */
function findLook(looks: Map<string, string>, id: string | null): string {
  const style = valueOf(looks.get(id ?? "") ?? "", "numStyleLink");
  const real = style && [...looks].find(([, xml]) => valueOf(xml, "styleLink") === style);
  return real ? real[0] : (id ?? "");
}

/** The list a paragraph is in, set on the paragraph itself or by its style. */
export function findListPlace(
  paragraph: string,
  styleId: string | null,
  styles: WordStyles,
  { looks, lists }: WordLists,
): ListPlace | null {
  const settings = [readSettings(paragraph), ...listParents(styles, styleId).map(({ xml }) => readSettings(xml))];
  const listId = settings.find((one) => one.listId !== null)?.listId;
  const list = listId ? lists.get(listId) : undefined;
  // "0" takes a paragraph out of the list that its style is in.
  if (!listId || listId === "0" || !list) return null;

  const level = settings.find((one) => one.level !== null)?.level;
  const look = looks.get(list.lookId) ?? "";
  return { listId, level: Number(level ?? levelOfStyle(look, styleId) ?? 0) };
}

function readSettings(xml: string): { listId: string | null; level: string | null } {
  const [settings] = /<w:numPr>[\s\S]*?<\/w:numPr>/.exec(xml) ?? [""];
  return { listId: valueOf(settings, "numId"), level: valueOf(settings, "ilvl") };
}

/** A list can say which of its levels belongs to a style. */
function levelOfStyle(look: string, styleId: string | null): string | null {
  const levels = [...look.matchAll(/(<w:lvl\s[^>]*>)[\s\S]*?<\/w:lvl>/g)];
  const mine = levels.find(([level]) => styleId && valueOf(level, "pStyle") === styleId);
  return mine ? attribute(mine[1], "w:ilvl") : null;
}

/** Lists that share a look count on from each other, unless one starts again by itself. */
export function countingKey({ lists }: WordLists, listId: string): string {
  const list = lists.get(listId);
  return list && !list.xml.includes("<w:startOverride") ? `look ${list.lookId}` : `list ${listId}`;
}

/** The number that a list starts with. */
export function firstNumber({ looks, lists }: WordLists, listId: string): number {
  const list = lists.get(listId);
  const override = list && valueOf(list.xml, "startOverride");
  const [level] = /<w:lvl\s[^>]*?w:ilvl="0"[\s\S]*?<\/w:lvl>/.exec(looks.get(list?.lookId ?? "") ?? "") ?? [""];
  return Number(override ?? valueOf(level, "start") ?? 1);
}
