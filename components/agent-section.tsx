import { io } from "next/cache";
import { agentSettings } from "@/lib/agent/settings";
import { databaseCode } from "@/lib/postgres/errors";
import { missingSettings } from "@/lib/settings";
import { listWaiting } from "@/lib/waiting/list-waiting";
import { AgentChat } from "./agent-chat";
import { MissingSettings } from "./missing-settings";

/** What waits for the manager and the chat, or the names of the settings it still needs. */
export async function AgentSection() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings(agentSettings);
  if (missing.length > 0) {
    return <MissingSettings names={missing} purpose="talk to the agent" />;
  }
  return <AgentChat waiting={await tryToListWaiting()} />;
}

/** Returns null if the database can't be reached. */
async function tryToListWaiting() {
  try {
    return await listWaiting();
  } catch (error) {
    process.stderr.write(`Couldn't load what is waiting (${databaseCode(error)}).\n`);
    return null;
  }
}
