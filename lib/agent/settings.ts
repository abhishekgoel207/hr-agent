import { llmSettings } from "../ai/settings";

/** What the agent needs to work. */
export const agentSettings: string[] = [...llmSettings, "DATABASE_URL"];
