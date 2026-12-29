import { createHash, timingSafeEqual } from "node:crypto";

// Real sign-in will replace this file.

/** The app stays locked until APP_PASSWORD is set. */
export function isPasswordSet(): boolean {
  return Boolean(sharedPassword());
}

/** Whether a request carries the shared password. Never true while none is set. */
export function hasPassword(headers: Headers): boolean {
  const password = sharedPassword();
  if (!password) return false;
  return isSame(typedPassword(headers), password);
}

function sharedPassword(): string | undefined {
  return process.env.APP_PASSWORD?.trim();
}

/** What was typed into the browser's password box. Any username is accepted. */
function typedPassword(headers: Headers): string {
  const header = headers.get("authorization") ?? "";
  const [scheme, login = ""] = header.split(" ");
  if (scheme.toLowerCase() !== "basic") return "";

  // The browser sends "username:password", encoded as base64.
  const text = Buffer.from(login, "base64").toString();
  return text.slice(text.indexOf(":") + 1);
}

/** Always takes the same time, so the speed of a reply gives no hints. */
function isSame(guess: string, password: string): boolean {
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(guess), hash(password));
}
