import "server-only";
import { generateText, jsonSchema, tool } from "ai";
import { z } from "zod";
import { plainReason, technicalNote } from "./errors";
import { callRules } from "./limits";
import { openOpenRouter } from "./openrouter";
import { getAiSetting } from "./settings";

const UNCLEAR = "The LLM's answer was unclear. Try again.";

type Question<Schema extends z.ZodObject> = {
  instructions: string;
  question: string;
  /** The form that the answer must have. */
  answer: Schema;
  maxTokens: number;
  timeLimitMs: number;
};

export type DataResult<Data> = { ok: true; data: Data } | { ok: false; reason: string };

/**
 * Asks the LLM one question and gets the answer as data, not as text. Now and
 * then it doesn't use the form. Asking changes nothing, so it is asked once more.
 */
export async function askForData<Schema extends z.ZodObject>(
  question: Question<Schema>,
): Promise<DataResult<z.infer<Schema>>> {
  const first = await ask(question);
  if (first.ok || first.reason !== UNCLEAR) return first;
  return ask(question);
}

async function ask<Schema extends z.ZodObject>({
  instructions,
  question,
  answer,
  maxTokens,
  timeLimitMs,
}: Question<Schema>): Promise<DataResult<z.infer<Schema>>> {
  const model = getAiSetting("LLM_MODEL");
  try {
    const { toolCalls } = await generateText({
      ...callRules,
      model: openOpenRouter()(model, {
        provider: { require_parameters: true },
        reasoning: { effort: "low" },
      }),
      instructions,
      prompt: question,
      tools: {
        answer: tool({
          description: "Give your whole answer here.",
          inputSchema: jsonSchema(z.toJSONSchema(answer, { io: "input" }) as Parameters<typeof jsonSchema>[0]),
        }),
      },
      toolChoice: { type: "tool", toolName: "answer" },
      maxOutputTokens: maxTokens,
      timeout: timeLimitMs,
    });
    const result = answer.safeParse(toolCalls[0]?.input);
    if (result.success) return { ok: true, data: result.data };
    // Only the names of the fields, never what was in them.
    const fields = result.error.issues.map(({ path }) => path.filter((part) => typeof part === "string").join("."));
    process.stderr.write(`The LLM's answer didn't fit the form: ${[...new Set(fields)].join(", ") || "no answer"}.\n`);
    return { ok: false, reason: UNCLEAR };
  } catch (error) {
    // Says what went wrong, but never includes the question, the answer or a key.
    process.stderr.write(`The LLM call failed. ${technicalNote(error)}\n`);
    return { ok: false, reason: plainReason(error, model) };
  }
}
