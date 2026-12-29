import "server-only";
import { embedMany } from "ai";
import { EMBEDDING_MODEL } from "./embedding-model";
import { plainReason, technicalNote } from "./errors";
import { callRules, TIME_LIMIT_MS } from "./limits";
import { openOpenRouter } from "./openrouter";

/** How many texts go in one request. */
const BATCH_SIZE = 50;

export type EmbeddingsResult =
  | { ok: true; embeddings: number[][] }
  | { ok: false; reason: string };

/** Creates one embedding for each text, in the same order. If one batch fails, there is no result. */
export async function createEmbeddings(
  texts: string[],
): Promise<EmbeddingsResult> {
  try {
    const embeddings: number[][] = [];
    for (let start = 0; start < texts.length; start += BATCH_SIZE) {
      embeddings.push(...(await embedBatch(texts.slice(start, start + BATCH_SIZE))));
    }
    return { ok: true, embeddings };
  } catch (error) {
    // Says what went wrong, but never includes a text or a key.
    process.stderr.write(`Creating embeddings failed. ${technicalNote(error)}\n`);
    return { ok: false, reason: plainReason(error, EMBEDDING_MODEL) };
  }
}

async function embedBatch(texts: string[]): Promise<number[][]> {
  const { embeddings } = await embedMany({
    ...callRules,
    model: openOpenRouter().textEmbeddingModel(EMBEDDING_MODEL),
    values: texts,
    abortSignal: AbortSignal.timeout(TIME_LIMIT_MS),
  });
  if (embeddings.length !== texts.length) {
    throw new Error("Some embeddings are missing.");
  }
  return embeddings;
}
