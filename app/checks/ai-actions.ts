"use server";

import { askLlm, type LlmResult } from "@/lib/ai/ask-llm";
import { countEmployeesTool } from "@/lib/ai/count-employees-tool";
import { createEmbedding } from "@/lib/ai/create-embedding";
import { embeddingSettings, llmSettings } from "@/lib/ai/settings";
import {
  embeddingText,
  llmQuestion,
  toolInstructions,
  toolQuestion,
} from "./ai-questions";
import { findProblem } from "@/lib/find-problem";

/** Added to every result: the moment it ended, and how long it took. */
type Timing = { time: string; seconds: number };

export type LlmTestResult = LlmResult & Timing;
export type EmbeddingTestResult = Timing &
  ({ ok: true; count: number; cost: number | null } | { ok: false; reason: string });

/** Asks the LLM one fixed question. Like the two below, it takes nothing from the page. */
export async function testLlm(): Promise<LlmTestResult> {
  return timed(async () => {
    const reason = await findProblem(llmSettings);
    return reason ? { ok: false, reason } : askLlm({ question: llmQuestion });
  });
}

/** Asks a question that the LLM can only answer with the app's tool. */
export async function testToolCall(): Promise<LlmTestResult> {
  return timed(async () => {
    const reason = await findProblem(llmSettings);
    if (reason) return { ok: false, reason };

    return askLlm({
      question: toolQuestion,
      instructions: toolInstructions,
      tools: { countEmployees: countEmployeesTool },
    });
  });
}

/** Creates one embedding, and sends only its size to the page. */
export async function testEmbeddings(): Promise<EmbeddingTestResult> {
  return timed(async () => {
    const reason = await findProblem(embeddingSettings);
    if (reason) return { ok: false, reason };

    const result = await createEmbedding(embeddingText);
    return result.ok
      ? { ok: true, count: result.embedding.length, cost: result.cost }
      : result;
  });
}

async function timed<Result>(
  check: () => Promise<Result>,
): Promise<Result & Timing> {
  const start = performance.now();
  const result = await check();
  const seconds = (performance.now() - start) / 1000;
  return { ...result, seconds, time: new Date().toISOString() };
}
