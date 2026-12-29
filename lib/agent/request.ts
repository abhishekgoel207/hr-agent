import type { ChatMessage } from "./chat";
import { describePay, type Pay } from "../pay";

/** What the tools know about the request they run in. */
export type AgentRequest = {
  id: string;
  messages: ChatMessage[];
  /** What was really saved while answering, in plain words. Filled in by the tools. */
  saved: string[];
};

/**
 * Whether an earlier reply showed this pay in full. The last message is always
 * the manager's, so they have had the chance to correct it.
 */
export function hasRepeatedPay({ messages }: AgentRequest, pay: Pay): boolean {
  const words = plain(describePay(pay));
  return messages.some(
    ({ role, text }) => role === "assistant" && plain(text).includes(words),
  );
}

/** Evens out spaces, capital letters and Markdown stars. */
function plain(text: string): string {
  return text.replaceAll("*", "").replace(/\s+/g, " ").toLowerCase();
}
