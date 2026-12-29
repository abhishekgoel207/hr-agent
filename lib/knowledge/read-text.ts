import { HTMLElement, type Node } from "node-html-parser";

export function isElement(node: Node): node is HTMLElement {
  return node instanceof HTMLElement;
}

/** The words in part of a document, with single spaces and no blank lines. */
export function readText(nodes: Node[]): string {
  return nodes
    .map(rawText)
    .join("")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function rawText(node: Node): string {
  if (!isElement(node)) return node.text;
  if (node.tagName === "BR") return "\n";
  if (isBackLink(node)) return "";
  const text = node.childNodes.map(rawText).join("");
  // Keeps the paragraphs and list items inside a table cell apart.
  return ["P", "LI", "TR"].includes(node.tagName) ? `${text}\n` : text;
}

/** The arrow that leads from a footnote back to its place in the text. */
function isBackLink(node: HTMLElement): boolean {
  return /^#(foot|end)note-ref-/.test(node.getAttribute("href") ?? "");
}
