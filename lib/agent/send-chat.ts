import { readEvents } from "../events/read";
import type { AgentUpdate, ChatMessage } from "./chat";

export type AgentOutcome = Extract<AgentUpdate, { type: "reply" | "failed" }>;

type Progress = Exclude<AgentUpdate, AgentOutcome>;

/** Sends the chat from the browser, and passes on each update until the agent is done. */
export async function sendChat(
  messages: ChatMessage[],
  onProgress: (update: Progress) => void,
): Promise<AgentOutcome> {
  try {
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });
    for await (const update of readEvents<AgentUpdate>(response)) {
      if (update.type === "reply" || update.type === "failed") return update;
      onProgress(update);
    }
  } catch {
    // Covers losing the connection and an answer that didn't come from the app.
  }
  return { type: "failed", reason: "The app stopped answering." };
}
