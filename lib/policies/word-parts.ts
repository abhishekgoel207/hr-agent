import type JSZip from "jszip";

const MAIN = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";

/** Gives a Word file an empty list of styles or of numbered lists, if it has none. */
export async function addPart(zip: JSZip, name: "styles" | "numbering") {
  if (zip.file(`word/${name}.xml`)) return;
  zip.file(
    `word/${name}.xml`,
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${name} xmlns:w="${MAIN}"></w:${name}>`,
  );
  const links = "word/_rels/document.xml.rels";
  const empty = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
  const oldLinks = ((await zip.file(links)?.async("string")) ?? empty).replace(/<Relationships([^>]*)\/>/, "<Relationships$1></Relationships>");
  zip.file(
    links,
    insertBefore(oldLinks, "</Relationships>", `<Relationship Id="rIdPolicy${name}" Type="${RELATIONSHIPS}/${name}" Target="${name}.xml"/>`),
  );
  const types = (await zip.file("[Content_Types].xml")?.async("string")) ?? "";
  zip.file(
    "[Content_Types].xml",
    insertBefore(types, "</Types>", `<Override PartName="/word/${name}.xml" ContentType="${CONTENT_TYPE}.${name}+xml"/>`),
  );
}

export function insertBefore(xml: string, end: string, added: string): string {
  const at = xml.lastIndexOf(end);
  if (at < 0) throw new Error("This Word file isn't built as expected.");
  return xml.slice(0, at) + added + xml.slice(at);
}

export function insertBeforeFirst(xml: string, pattern: RegExp, added: string): string {
  const at = xml.search(pattern);
  if (at < 0) throw new Error("This Word file isn't built as expected.");
  return xml.slice(0, at) + added + xml.slice(at);
}

/** Hands out numbers that no list in the file uses yet. */
export function nextNumber(xml: string, name: string): () => number {
  let last = Math.max(0, ...[...xml.matchAll(new RegExp(`\\s${name}="(\\d+)"`, "g"))].map(([, number]) => Number(number)));
  return () => (last += 1);
}
