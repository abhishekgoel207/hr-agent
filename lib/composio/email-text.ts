import { parse } from "node-html-parser";
import type { MessagePart } from "./gmail";

/** Everything after one of these is an older email, copied below the new one. */
const OLD_EMAIL_STARTS = [
  /^-{2,}\s*(original message|forwarded message|ursprüngliche nachricht)\s*-{2,}/i,
  /^_{10,}$/,
  // Outlook writes a small block with these lines on top of the old email.
  /^\*?from:\*?\s.+$/i,
];

/** The line above an old email, such as "On Mon, Mar 1, 2027 at 9:30 AM HR <hr@example.com> wrote:". It can be split over lines. */
const WROTE = /(^|\n)[ \t]*(on|am|le|el)\s[^\n]{0,200}(\n[^\n]{0,200}){0,3}?(wrote|schrieb|a écrit|escribió)\s?:[ \t]*(?=\n|$)/gi;

/**
 * Only what the person wrote themselves. The email they answer is copied below
 * or between their words, and it holds the words "I accept".
 */
export function readNewText(payload: MessagePart, ownTexts: string[]): string {
  const plain = findPart(payload, "text/plain");
  const html = findPart(payload, "text/html");
  const text = plain?.trim() ? plain : htmlToText(html ?? "");
  return withoutOwnLines(withoutOldEmails(text), ownTexts);
}

/** Whether anything is attached. Pictures inside a signature count too, because we can't tell. */
export function hasAttachment(part: MessagePart): boolean {
  return Boolean(part.filename) || (part.parts ?? []).some(hasAttachment);
}

function findPart(part: MessagePart, type: string): string | null {
  if (part.mimeType === type && part.body?.data && !part.filename) {
    return Buffer.from(part.body.data, "base64url").toString("utf8");
  }
  for (const inside of part.parts ?? []) {
    const found = findPart(inside, type);
    if (found !== null) return found;
  }
  return null;
}

function htmlToText(html: string): string {
  const page = parse(html, { blockTextElements: { style: false, script: false } });
  for (const old of page.querySelectorAll("blockquote, .gmail_quote, .gmail_attr, style, script, head")) old.remove();
  const outlook = page.querySelector("#divRplyFwdMsg, #appendonsend, #mail-editor-reference-message-container");
  if (outlook) removeFrom(outlook);
  return page.structuredText;
}

/** Takes out an element and everything after it. */
function removeFrom(element: ReturnType<typeof parse>) {
  let next = element.nextElementSibling;
  while (next) {
    const after = next.nextElementSibling;
    next.remove();
    next = after;
  }
  element.remove();
}

function withoutOldEmails(text: string): string {
  const lines = text.replaceAll("\r\n", "\n").replaceAll("\u00a0", " ").replace(WROTE, "\n").split("\n");
  const end = lines.findIndex((line) => OLD_EMAIL_STARTS.some((start) => start.test(line.trim())));
  return (end < 0 ? lines : lines.slice(0, end)).filter((line) => !/^\s*>/.test(line)).join("\n");
}

/** A last safety net: any longer line that stands in one of our own emails isn't the person's. */
function withoutOwnLines(text: string, ownTexts: string[]): string {
  const plain = (words: string) => words.replace(/\s+/g, " ").trim().toLowerCase();
  const own = ownTexts.map(plain).join(" ");
  return text
    .split("\n")
    .filter((line) => plain(line).length < 20 || !own.includes(plain(line)))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
