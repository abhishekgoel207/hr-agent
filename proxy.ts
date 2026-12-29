import { NextResponse, type NextRequest } from "next/server";
import { hasPassword, isPasswordSet } from "@/lib/shared-password";

/** The only addresses that open without the password. They must match exactly. */
const openAddresses = [
  // Render opens this to check that the app is running.
  "/api/health",
  // Composio can't type a password. This address checks its signature instead.
  "/api/webhooks/composio",
];

/**
 * Asks for one shared password before anything is shown. Next.js runs this on
 * every request. Real sign-in will replace this file.
 */
export function proxy(request: NextRequest): Response {
  if (openAddresses.includes(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  if (!isPasswordSet()) {
    return new Response("This app is locked until its password is set.", {
      status: 503,
    });
  }
  if (hasPassword(request.headers)) return NextResponse.next();

  return new Response("This app needs a password.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="HR Agent", charset="UTF-8"' },
  });
}
