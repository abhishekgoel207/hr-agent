import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Asks for one shared password before anything is shown. Next.js runs this on
 * every request. Real sign-in will replace this file.
 */
export function proxy(request: NextRequest): Response {
  // Render opens this address to check that the app is running.
  if (request.nextUrl.pathname === "/api/health") return NextResponse.next();

  const password = process.env.APP_PASSWORD?.trim();
  if (!password) {
    return new Response("This app is locked until its password is set.", {
      status: 503,
    });
  }
  if (isSame(typedPassword(request), password)) return NextResponse.next();

  return new Response("This app needs a password.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="HR Agent", charset="UTF-8"' },
  });
}

/** What was typed into the browser's password box. Any username is accepted. */
function typedPassword(request: NextRequest): string {
  const header = request.headers.get("authorization") ?? "";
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
