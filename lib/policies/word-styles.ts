import { attribute } from "./xml";

/** The styles of a Word file, by ID. */
export type WordStyles = Map<string, WordStyle>;

export type WordStyle = {
  id: string;
  name: string;
  type: string;
  isDefault: boolean;
  basedOn: string | null;
  xml: string;
};

export function readStyles(xml: string): WordStyles {
  const styles = [...xml.matchAll(/<w:style\s[^>]*>[\s\S]*?<\/w:style>/g)].map(([style]) => {
    const [tag] = /^<w:style\s[^>]*>/.exec(style) ?? [""];
    return {
      id: attribute(tag, "w:styleId") ?? "",
      name: valueOf(style, "name") ?? "",
      type: attribute(tag, "w:type") ?? "paragraph",
      isDefault: ["1", "true", "on"].includes(attribute(tag, "w:default") ?? ""),
      basedOn: valueOf(style, "basedOn"),
      xml: style,
    };
  });
  return new Map(styles.map((style) => [style.id, style]));
}

/** The style of a paragraph that names none. */
export function defaultParagraphStyle(styles: WordStyles): string | null {
  return [...styles.values()].find(({ type, isDefault }) => type === "paragraph" && isDefault)?.id ?? null;
}

/** A style and those it builds on, nearest first. */
export function listParents(styles: WordStyles, id: string | null): WordStyle[] {
  const chain: WordStyle[] = [];
  let style = id ? styles.get(id) : undefined;
  while (style && !chain.includes(style)) {
    chain.push(style);
    style = style.basedOn ? styles.get(style.basedOn) : undefined;
  }
  return chain;
}

/** Every style that some XML uses, with those they build on. */
export function listUsedStyles(styles: WordStyles, xml: string): WordStyle[] {
  const ids = [...xml.matchAll(/<w:(?:pStyle|rStyle|tblStyle)\s[^>]*?w:val="([^"]*)"/g)].map(([, id]) => id);
  return [...new Set(ids.flatMap((id) => listParents(styles, id)))];
}

/** The value of a simple setting, such as <w:basedOn w:val="Normal"/>. */
export function valueOf(xml: string, name: string): string | null {
  return new RegExp(`<w:${name}\\s[^>]*?w:val="([^"]*)"`).exec(xml)?.[1] ?? null;
}
