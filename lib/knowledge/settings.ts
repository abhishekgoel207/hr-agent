import { embeddingSettings } from "../ai/settings";
import { originalSettings } from "../composio/settings";

/** What the app needs to accept a document on the Knowledge page. */
export const uploadSettings: string[] = [
  ...originalSettings,
  ...embeddingSettings,
  "CONTEXT_DATABASE_URL",
];
