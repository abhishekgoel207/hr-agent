/** Marks that people leave in a template for something to fill in. */
const BLANKS =
  /_{2,}|\.{5,}|…{2,}|\{\{.*?\}\}|\{[^{}\n]{1,80}\}|\[[^\][\n]{0,120}\]|<<[^<>\n]{1,80}>>|<[^<>\n]{2,80}>|«[^»\n]*»|\b[Xx]{3,}\b|\b(?:TBD|TBC)\b/g;

export function findBlanks(text: string): { start: number; end: number }[] {
  return [...text.matchAll(BLANKS)].map(({ index, 0: blank }) => ({
    start: index,
    end: index + blank.length,
  }));
}

export function isBlank(text: string): boolean {
  return new RegExp(BLANKS.source).test(text);
}
