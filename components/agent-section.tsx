import { io } from "next/cache";
import { agentSettings } from "@/lib/agent/settings";
import { missingSettings } from "@/lib/settings";
import { AgentChat } from "./agent-chat";
import { MissingSettings } from "./missing-settings";

/** The chat, or the names of the settings it still needs. */
export async function AgentSection() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings(agentSettings);
  if (missing.length > 0) {
    return <MissingSettings names={missing} purpose="talk to the agent" />;
  }
  return <AgentChat />;
}
