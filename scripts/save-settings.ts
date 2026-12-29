import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILE = ".env.local";

/** Writes settings into .env.local. Every other line stays as it is. */
export function saveSettings(settings: Record<string, string>) {
  let text = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
  for (const [name, value] of Object.entries(settings)) {
    text = setLine(text, name, value);
  }
  writeFileSync(FILE, text);
}

/** Replaces the setting's line, or adds one at the end. */
function setLine(text: string, name: string, value: string): string {
  const line = `${name}=${quoteIfNeeded(value)}`;
  const oldLine = new RegExp(`^${name}=.*$`, "gm");
  if (oldLine.test(text)) return text.replace(oldLine, () => line);

  const separator = text === "" || text.endsWith("\n") ? "" : "\n";
  return `${text}${separator}${line}\n`;
}

/** Without quotes, a value would be cut off at a "#" or a space. */
function quoteIfNeeded(value: string): string {
  return /^[\w+/=.:-]+$/.test(value) ? value : `"${value}"`;
}
