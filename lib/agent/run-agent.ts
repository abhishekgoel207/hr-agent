import "server-only";
import { randomUUID } from "node:crypto";
import { generateText, isStepCount, type ModelMessage } from "ai";
import { plainReason, technicalNote } from "../ai/errors";
import { callRules } from "../ai/limits";
import { openOpenRouter } from "../ai/openrouter";
import { getAiSetting } from "../ai/settings";
import type { AgentUpdate, ChatMessage } from "./chat";
import { readInstructions } from "./instructions";
import { AGENT_TIME_LIMIT_MS, MAX_AGENT_STEPS, MAX_STEP_TOKENS } from "./limits";
import type { AgentRequest } from "./request";
import { createTools } from "./tools";

type Report = (update: AgentUpdate) => void;

/**
 * Every message starts with a search. The chat holds no IDs or saved details,
 * so this makes the agent work from the database and not from memory.
 */
const searchFirst = {
  toolChoice: { type: "tool", toolName: "find_employee" },
} as const;

/** Lets the agent work on the manager's last message, and reports each step and the reply. */
export async function runAgent(messages: ChatMessage[], report: Report): Promise<void> {
  const model = getAiSetting("LLM_MODEL");
  const request: AgentRequest = { id: randomUUID(), messages, saved: [] };
  report({ type: "step", text: "Thinking…" });

  try {
    const { text, finishReason } = await generateHonestly(model, request, report);
    const reason = findProblem(text, finishReason);
    report(
      reason
        ? { type: "failed", reason }
        : { type: "reply", text: text.trim(), saved: request.saved },
    );
  } catch (error) {
    // Says what went wrong, but never includes a message, a name, pay or a key.
    process.stderr.write(`The agent stopped. ${technicalNote(error)}\n`);
    report({ type: "failed", reason: plainReason(error, model) });
  }
}

/** Has the agent go on once more if it says that it saved something when it didn't. */
async function generateHonestly(model: string, request: AgentRequest, report: Report) {
  const signal = AbortSignal.timeout(AGENT_TIME_LIMIT_MS);
  const history: ModelMessage[] = request.messages.map(({ role, text }) => ({
    role,
    content: text,
  }));
  const first = await generate({
    ...{ model, history, request, report, signal },
    startsWithSearch: true,
    maxSteps: MAX_AGENT_STEPS,
  });
  const stepsLeft = MAX_AGENT_STEPS - first.steps.length;
  if (request.saved.length > 0 || !claimsSave(first.text) || stepsLeft < 1) return first;

  const correction: ModelMessage = {
    role: "user",
    content:
      "[Automatic check by the app, not from the manager] Nothing was saved while you answered this message. If something should have been saved, save it now with update_employee_record. Then write your whole reply to the manager again, and say only what is true. Don't mention this check.",
  };
  return generate({
    ...{ model, request, report, signal },
    history: [...history, ...first.responseMessages, correction],
    startsWithSearch: false,
    maxSteps: stepsLeft,
  });
}

/** Whether a reply sounds as if something was just saved. A false alarm only costs one more step. */
function claimsSave(text: string): boolean {
  return /\b(I|I've|I have|we've|now|just|been)\s+(\w+\s+)?(saved|created|updated|added|recorded|changed|set)\b|\bis now complete\b/i.test(
    text.replaceAll("’", "'"),
  );
}

type Generation = {
  model: string;
  history: ModelMessage[];
  request: AgentRequest;
  report: Report;
  signal: AbortSignal;
  startsWithSearch: boolean;
  maxSteps: number;
};

async function generate({
  model,
  history,
  request,
  report,
  signal,
  startsWithSearch,
  maxSteps,
}: Generation) {
  return generateText({
    ...callRules,
    // Its default is to think as long as it can, which would use up the time limit.
    model: openOpenRouter()(model, {
      provider: { require_parameters: true },
      reasoning: { effort: "low" },
    }),
    instructions: await readInstructions(),
    messages: history,
    tools: createTools(request, report),
    prepareStep: ({ stepNumber }) =>
      startsWithSearch && stepNumber === 0 ? searchFirst : undefined,
    stopWhen: isStepCount(maxSteps),
    maxOutputTokens: MAX_STEP_TOKENS,
    abortSignal: signal,
  });
}

/** Why a reply can't be shown, or null when it can. */
function findProblem(text: string, finishReason: string): string | null {
  if (finishReason === "tool-calls") return "This took too many steps.";
  if (finishReason === "length") return "The reply was too long to finish.";
  return text.trim() ? null : "The agent sent back an empty reply.";
}
