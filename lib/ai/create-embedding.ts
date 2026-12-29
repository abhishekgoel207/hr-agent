import "server-only";
import { embed } from "ai";
import { totalCost } from "./cost";
import { plainReason, technicalNote } from "./errors";
import { callRules, TIME_LIMIT_MS } from "./limits";
import { openOpenRouter } from "./openrouter";

const EMBEDDING_MODEL = "openai/text-embedding-3-small";

export type EmbeddingResult =
  | { ok: true; embedding: number[]; cost: number | null }
  | { ok: false; reason: string };

/** Turns a text into a list of numbers that stands for its meaning. */
export async function createEmbedding(text: string): Promise<EmbeddingResult> {
  try {
    const { embedding, providerMetadata } = await embed({
      ...callRules,
      model: openOpenRouter().textEmbeddingModel(EMBEDDING_MODEL),
      value: text,
      abortSignal: AbortSignal.timeout(TIME_LIMIT_MS),
    });
    return { ok: true, embedding, cost: totalCost([providerMetadata]) };
  } catch (error) {
    // Says what went wrong, but never includes the text or a key.
    process.stderr.write(`Creating an embedding failed. ${technicalNote(error)}\n`);
    return { ok: false, reason: plainReason(error, EMBEDDING_MODEL) };
  }
}
