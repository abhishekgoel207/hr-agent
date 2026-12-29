import { readReceivedEmail } from "@/lib/composio/received-email";
import { readTrustedEvent } from "@/lib/composio/webhook-event";
import { saveReceivedEmail } from "@/lib/db/received-emails";

/**
 * Composio calls this when an email reaches the HR mailbox. It skips the shared
 * password, so the signature is checked before anything else.
 */
export async function POST(request: Request): Promise<Response> {
  const event = await readTrustedEvent(request);
  if (!event) return new Response("Refused", { status: 401 });

  try {
    const email = readReceivedEmail(event);
    if (!email) return new Response("Ignored");
    await saveReceivedEmail(email);
    return new Response("Saved");
  } catch (error) {
    // None of these errors repeat what's in the email.
    process.stderr.write(`Couldn't save a received email. ${String(error)}\n`);
    // An error makes Composio try again, up to 3 times.
    return new Response("Not saved", { status: 500 });
  }
}
