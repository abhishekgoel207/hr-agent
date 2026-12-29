import "server-only";
import { generateText, isStepCount, type StepResult, type ToolSet } from "ai";
import { totalCost } from "./cost";
import { plainReason, technicalNote } from "./errors";
import {
  callRules,
  MAX_ANSWER_TOKENS,
  MAX_STEPS,
  TIME_LIMIT_MS,
} from "./limits";
import { openOpenRouter } from "./openrouter";
import { getAiSetting } from "./settings";

type Question = {
  question: string;
  instructions?: string;
  tools?: ToolSet;
  /** "low" is faster, for simple tasks. Without it, the model decides, and may think for long. */
  thinking?: "low";
};

/** A tool that really ran, and what it gave the LLM. */
export type ToolUse = { name: string; output: unknown };

export type LlmResult =
  | { ok: true; answer: string; toolUses: ToolUse[]; cost: number | null }
  | { ok: false; reason: string };

/** Asks the LLM named in LLM_MODEL one question. It can use the tools it is given. */
export async function askLlm(question: Question): Promise<LlmResult> {
  const model = getAiSetting("LLM_MODEL");

  try {
    const { text, finishReason, steps } = await generate(model, question);
    const problem = findProblem(text, finishReason, steps);
    if (problem) return { ok: false, reason: problem };

    return {
      ok: true,
      answer: text.trim(),
      toolUses: steps.flatMap(listToolUses),
      cost: totalCost(steps.map((step) => step.providerMetadata)),
    };
  } catch (error) {
    // Says what went wrong, but never includes the question, the answer or a key.
    process.stderr.write(`The LLM call failed. ${technicalNote(error)}\n`);
    return { ok: false, reason: plainReason(error, model) };
  }
}

function generate(
  model: string,
  { question, instructions, tools, thinking }: Question,
) {
  return generateText({
    ...callRules,
    // Skips providers that would ignore a setting, such as the maximum length.
    model: openOpenRouter()(model, {
      provider: { require_parameters: true },
      ...(thinking && { reasoning: { effort: thinking } }),
    }),
    instructions,
    prompt: question,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    maxOutputTokens: MAX_ANSWER_TOKENS,
    timeout: TIME_LIMIT_MS,
  });
}

/** Why an answer can't be used, or null when it can. */
function findProblem(
  text: string,
  finishReason: string,
  steps: StepResult<ToolSet>[],
): string | null {
  if (steps.some(hasFailedTool)) {
    return "The LLM used a tool, but the tool failed.";
  }
  if (finishReason === "length") {
    return "The answer reached the maximum length before it was finished.";
  }
  return text.trim() ? null : "The LLM sent back an empty answer.";
}

function hasFailedTool(step: StepResult<ToolSet>): boolean {
  return step.content.some((part) => part.type === "tool-error");
}

function listToolUses(step: StepResult<ToolSet>): ToolUse[] {
  return step.toolResults.map(({ toolName, output }) => ({
    name: toolName,
    output,
  }));
}
