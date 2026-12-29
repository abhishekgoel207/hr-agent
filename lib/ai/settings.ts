import { requireSetting } from "../settings";

export type AiSettingName = "OPENROUTER_API_KEY" | "LLM_MODEL";

/** What the app needs to ask the LLM. */
export const llmSettings: AiSettingName[] = ["OPENROUTER_API_KEY", "LLM_MODEL"];

/** What the app needs to create embeddings. */
export const embeddingSettings: AiSettingName[] = ["OPENROUTER_API_KEY"];

export function getAiSetting(name: AiSettingName): string {
  return requireSetting(name);
}
