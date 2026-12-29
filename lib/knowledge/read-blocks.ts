import { parse, type HTMLElement, type Node } from "node-html-parser";
import { readTable } from "./read-table";
import { isElement, readText } from "./read-text";

/** One part of a document, in reading order. */
export type Block =
  | { type: "heading"; level: number; text: string }
  /** A paragraph, a list item or a table row. A row is never split. */
  | { type: "text" | "row"; text: string };

/** The document's own title is above every heading. */
const TITLE_LEVEL = 0;

/** Lists the headings, paragraphs, list items and table rows of a document. */
export function readBlocks(html: string): Block[] {
  return parse(html)
    .childNodes.filter(isElement)
    .flatMap(readElement)
    .filter(({ text }) => text !== "");
}

function readElement(element: HTMLElement): Block[] {
  const { tagName } = element;
  if (/^H[1-6]$/.test(tagName)) return [readHeading(element)];
  if (tagName === "UL" || tagName === "OL") return readList(element);
  if (tagName === "TABLE") {
    return readTable(element).map((text) => ({ type: "row", text }));
  }
  if (isContentsLine(element)) return [];
  return [{ type: "text", text: readText(element.childNodes) }];
}

function readHeading(element: HTMLElement): Block {
  return {
    type: "heading",
    level: element.classList.contains("title")
      ? TITLE_LEVEL
      : Number(element.tagName[1]),
    text: readText(element.childNodes).replaceAll("\n", " "),
  };
}

function readList(list: HTMLElement, depth = 0): Block[] {
  const items = list.childNodes
    .filter(isElement)
    .flatMap((item) => readItem(item, depth));
  // Footnotes come last, after the final section, but they don't belong to it.
  return isNotes(list)
    ? [{ type: "heading", level: TITLE_LEVEL, text: "Notes" }, ...items]
    : items;
}

function readItem(item: HTMLElement, depth: number): Block[] {
  const isList = (node: Node): node is HTMLElement =>
    isElement(node) && ["UL", "OL"].includes(node.tagName);

  const text = readText(item.childNodes.filter((node) => !isList(node)));
  const nested = item.childNodes
    .filter(isList)
    .flatMap((list) => readList(list, depth + 1));
  if (!text) return nested;
  return [{ type: "text", text: `${"  ".repeat(depth)}- ${text}` }, ...nested];
}

function isNotes(list: HTMLElement): boolean {
  const id = list.querySelector("li")?.id ?? "";
  return /^(foot|end)note-/.test(id);
}

/** A line that is only a link to another place in the document, as in a table of contents. */
function isContentsLine(element: HTMLElement): boolean {
  const links = element
    .querySelectorAll("a")
    .filter((link) => link.getAttribute("href")?.startsWith("#"));
  if (links.length === 0) return false;
  const withoutSpaces = (nodes: Node[]) => readText(nodes).replace(/\s/g, "");
  return withoutSpaces(links) === withoutSpaces(element.childNodes);
}
