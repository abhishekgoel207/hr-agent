import { llmSettings } from "../ai/settings";
import { letterSettings } from "../composio/settings";

/** What the agent needs to work. */
export const agentSettings: string[] = [
  ...llmSettings,
  ...letterSettings,
  "DATABASE_URL",
  "CONTEXT_DATABASE_URL",
];
