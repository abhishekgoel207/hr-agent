import type { Block } from "./read-blocks";

export type TextBlock = Exclude<Block, { type: "heading" }>;

export type Section = {
  /** The headings that lead to it, such as "Time Off > Parental leave". Null before the first heading. */
  title: string | null;
  blocks: TextBlock[];
};

/** Starts a new section at every heading. Headings with no text of their own are left out. */
export function splitSections(blocks: Block[]): Section[] {
  const sections: Section[] = [{ title: null, blocks: [] }];
  let path: Extract<Block, { type: "heading" }>[] = [];

  for (const block of blocks) {
    if (block.type === "heading") {
      path = [...path.filter(({ level }) => level < block.level), block];
      const title = path.map(({ text }) => text).join(" > ");
      sections.push({ title, blocks: [] });
    } else {
      sections[sections.length - 1].blocks.push(block);
    }
  }
  return sections.filter((section) => section.blocks.length > 0);
}
