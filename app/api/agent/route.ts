import { readChat, type AgentUpdate } from "@/lib/agent/chat";
import { runAgent } from "@/lib/agent/run-agent";
import { agentSettings } from "@/lib/agent/settings";
import { sendEvent, sendEvents } from "@/lib/events/send";
import { missingSettings } from "@/lib/settings";
import { hasPassword } from "@/lib/shared-password";

/** Takes the chat from the Agent page, and answers with the agent's steps and reply. */
export async function POST(request: Request): Promise<Response> {
  // Checked here too, so this never relies on proxy.ts alone.
  if (!hasPassword(request.headers)) {
    return refuse(401, "Reload the page and enter the password.");
  }
  // Browsers let other websites send plain text here, but not this type.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return refuse(415, "This message can't be read.");
  }
  const missing = missingSettings(agentSettings);
  if (missing.length > 0) {
    return refuse(503, `Missing settings: ${missing.join(", ")}.`);
  }
  const messages = readChat(await request.json().catch(() => null));
  if (!messages) {
    return refuse(
      400,
      "This chat is too long, or a message is. Refresh the page, then write “Continue with” and the person's name.",
    );
  }
  return sendEvents<AgentUpdate>((report) => runAgent(messages, report), describeFailure);
}

function refuse(status: number, reason: string): Response {
  return sendEvent(status, { type: "failed", reason } satisfies AgentUpdate);
}

function describeFailure(error: unknown): AgentUpdate {
  // Only the kind of error, because its message could repeat what was typed.
  const kind = error instanceof Error ? error.name : "Unknown problem";
  process.stderr.write(`The agent failed. ${kind}\n`);
  return { type: "failed", reason: "The agent couldn't start." };
}
