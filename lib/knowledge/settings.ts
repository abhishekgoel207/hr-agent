import { embeddingSettings, llmSettings } from "../ai/settings";
import { originalSettings } from "../composio/settings";

/** What the app needs to search the policies. */
export const searchSettings: string[] = [
  ...llmSettings,
  "CONTEXT_DATABASE_URL",
];

/** What the app needs to accept a document on the Knowledge page. */
export const uploadSettings: string[] = [
  ...originalSettings,
  ...embeddingSettings,
  "LLM_MODEL",
  "CONTEXT_DATABASE_URL",
];
