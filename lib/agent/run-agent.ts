import "server-only";
import { randomUUID } from "node:crypto";
import { generateText, isStepCount, type ModelMessage } from "ai";
import { plainReason, technicalNote } from "../ai/errors";
import { callRules } from "../ai/limits";
import { openOpenRouter } from "../ai/openrouter";
import { getAiSetting } from "../ai/settings";
import { listInstructions } from "../context/instructions";
import { databaseCode } from "../postgres/errors";
import type { AgentUpdate, ChatMessage } from "./chat";
import { describeInstructions, readInstructions } from "./instructions";
import { listMatching } from "./instruction-tools";
import { AGENT_TIME_LIMIT_MS, MAX_AGENT_STEPS, MAX_STEP_TOKENS } from "./limits";
import type { AgentRequest } from "./request";
import { startTimeBudget } from "./time-budget";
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
  const instructions = await tryToLoadInstructions();
  if (!instructions) {
    return report({ type: "failed", reason: "Your standing instructions couldn't be loaded. Try again." });
  }
  const time = startTimeBudget(AGENT_TIME_LIMIT_MS);
  const request: AgentRequest = {
    ...{ id: randomUUID(), messages, time },
    ...{ saved: [], pleaseCheck: [], templates: new Map(), policies: new Map(), hasCorrectedLetter: false, draftTries: 0 },
    ...{ instructions, person: null, cards: [], hasNotedUse: false },
  };
  report({ type: "step", text: "Thinking…" });

  try {
    const { text, finishReason } = await generateHonestly(model, request, report);
    const reason = findProblem(text, finishReason);
    report(
      reason
        ? { type: "failed", reason }
        : {
            type: "reply",
            text: text.trim(),
            saved: request.saved,
            pleaseCheck: request.pleaseCheck,
            cards: request.cards,
          },
    );
  } catch (error) {
    // Says what went wrong, but never includes a message, a name, pay or a key.
    process.stderr.write(`The agent stopped. ${technicalNote(error)}\n`);
    report({ type: "failed", reason: plainReason(error, model) });
  } finally {
    time.end();
  }
}

/** Without them the agent could ignore what the manager asked for, so it doesn't start. */
async function tryToLoadInstructions() {
  try {
    return await listInstructions();
  } catch (error) {
    process.stderr.write(`Couldn't load standing instructions (${databaseCode(error)}).\n`);
  }
}

/** Has the agent go on once more if it says that it did something when it didn't. */
async function generateHonestly(model: string, request: AgentRequest, report: Report) {
  const { signal } = request.time;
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
  const problems = findFalseClaims(first.text, request);
  if (problems.length === 0 || stepsLeft < 1) return first;

  const correction: ModelMessage = {
    role: "user",
    content: `[Automatic check by the app, not from the manager] ${problems.join(" ")} Then write your whole reply to the manager again, and say only what is true. Don't mention this check.`,
  };
  return generate({
    ...{ model, request, report, signal },
    history: [...history, ...first.responseMessages, correction],
    startsWithSearch: false,
    maxSteps: stepsLeft,
  });
}

/** What a reply says that didn't happen, with what to do about it. */
function findFalseClaims(text: string, request: AgentRequest): string[] {
  const { saved, cards, person, hasNotedUse } = request;
  const problems: string[] = [];
  if (saved.length === 0 && claimsSave(text)) {
    problems.push("Nothing was saved while you answered this message. If something should have been saved or drafted, do it now with the right tool. You can never save a standing instruction yourself.");
  }
  if (cards.length === 0 && /\b(press|click|tap)\w*\W+(the\s+)?(save|remove)\b/i.test(text)) {
    problems.push("The manager sees no button. If you want to show one, use propose_instruction or offer_to_forget now.");
  }
  if (person && !hasNotedUse && listMatching(request).length > 0 && /\bas you(['’]ve)? (asked|wanted|told|said|instructed|requested)\b|\bstanding instruction/i.test(text)) {
    problems.push("If you followed a saved standing instruction, note it now with note_instructions_used.");
  }
  return problems;
}

/** Whether a reply sounds as if something was just saved. A false alarm only costs one more step. */
function claimsSave(text: string): boolean {
  return /\b(I|I've|I have|we've|now|just|been)\s+(\w+\s+)?(saved|created|updated|added|recorded|changed|set|drafted|made)\b|\bis now complete\b/i.test(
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
  const basics = await readInstructions();
  const describe = () => `${basics}\n\n${describeInstructions(request)}`;
  return generateText({
    ...callRules,
    // Its default is to think as long as it can, which would use up the time limit.
    model: openOpenRouter()(model, {
      provider: { require_parameters: true },
      reasoning: { effort: "low" },
    }),
    messages: history,
    tools: createTools(request, report),
    instructions: describe(),
    // Written again for each step, because the person may be known only by now.
    prepareStep: ({ stepNumber }) => ({
      instructions: describe(),
      ...(startsWithSearch && stepNumber === 0 && searchFirst),
    }),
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
