import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { countUse } from "../context/instructions";
import { documentCountry } from "../context/schema";
import { noteInstructionUse } from "../db/instruction-use";
import { checkInstruction } from "../instructions/check-instruction";
import {
  appliesTo,
  describeInstruction,
  MAX_INSTRUCTIONS,
  type Instruction,
  type InstructionText,
} from "../instructions/instruction";
import { keepProposal } from "../instructions/proposals";
import type { AgentRequest } from "./request";
import { runTool, type Report } from "./run-tool";
import { toolInput } from "./tool-input";

const proposalInput = z.object({
  country: z.enum(documentCountry.enumValues).describe("BOTH when the manager didn't limit it to one country."),
  employmentType: z.enum(["full_time", "contractor", "both"]),
  when: z
    .string()
    .min(3)
    .max(200)
    .describe('Only the moment it applies, such as "at the start of an onboarding" or "before drafting a letter". Never who it is for.'),
  action: z.string().min(3).max(400).describe('What to do, short and clear, such as "ask for the reporting manager".'),
  replacesIds: z
    .array(z.string())
    .max(MAX_INSTRUCTIONS)
    .optional()
    .describe("IDs of saved instructions that this one replaces, only after the manager chose the new one."),
});

/** The tools for the manager's standing instructions. None of them can save or remove one. */
export function createInstructionTools(request: AgentRequest, report: Report) {
  return {
    propose_instruction: tool({
      description:
        "Show the manager a standing instruction with the buttons Save and Not now. Use it when they said how they want something done from now on for more than one person. It saves nothing: only the manager's button does.",
      inputSchema: toolInput(proposalInput),
      execute: (input) =>
        runTool(report, "Checking the instruction", () => propose(request, input)),
    }),
    offer_to_forget: tool({
      description:
        "Show the manager a button that removes one saved standing instruction. It removes nothing by itself.",
      inputSchema: toolInput(z.object({ instructionId: z.string() })),
      execute: async ({ instructionId }) => offerToForget(request, instructionId),
    }),
    note_instructions_used: tool({
      description:
        "Note which saved standing instructions change what you do or ask for the person you are working on. Use it before you write the reply that follows them.",
      inputSchema: toolInput(z.object({ instructionIds: z.array(z.string()).min(1).max(MAX_INSTRUCTIONS) })),
      execute: ({ instructionIds }) =>
        runTool(report, "Following your instructions", () => noteUse(request, instructionIds)),
    }),
  };
}

async function propose(request: AgentRequest, input: z.infer<typeof proposalInput>) {
  const { country, employmentType, when, action, replacesIds = [] } = input;
  const replaced = request.instructions.filter(({ id }) => replacesIds.includes(id));
  if (request.instructions.length - replaced.length >= MAX_INSTRUCTIONS) {
    return { refused: [`There are already ${MAX_INSTRUCTIONS} standing instructions, which is the most. Ask the manager to remove some first.`] };
  }
  const text: InstructionText = {
    country,
    employmentType: employmentType === "both" ? null : employmentType,
    pattern: when,
    suggestedAction: action,
  };
  // Only what the manager wrote counts. Templates, records and the agent's replies never do.
  const managerMessages = request.messages.filter(({ role }) => role === "user").map((message) => message.text);
  const check = await checkInstruction(text, managerMessages.slice(-8), request.instructions, replaced.map(({ id }) => id));
  if (!check.ok) return { refused: check.reasons };

  const wording = describeInstruction(text);
  request.cards.push({
    type: "save",
    proposalId: keepProposal(text, replaced.map(({ id }) => id)),
    wording,
    replaces: replaced.map(describeInstruction),
  });
  return { shownToManager: wording, note: "It is not saved. Say that they can press Save, or tell you what to change." };
}

function offerToForget(request: AgentRequest, instructionId: string) {
  const instruction = request.instructions.find(({ id }) => id === instructionId);
  if (!instruction) return { refused: ["There is no saved instruction with this ID."] };
  const wording = describeInstruction(instruction);
  request.cards.push({ type: "forget", instructionId, wording });
  return { shownToManager: wording, note: "It still applies until the manager presses Remove." };
}

async function noteUse(request: AgentRequest, ids: string[]) {
  const { person } = request;
  if (!person) return { refused: ["Read or create the person's record first."] };
  const used = listMatching(request).filter(({ id }) => ids.includes(id));
  if (used.length === 0) return { refused: ["None of these apply to this person, so don't follow them."] };

  request.hasNotedUse = true;
  const added = await noteInstructionUse(
    person.id,
    used.map((instruction) => ({ instruction, wording: describeInstruction(instruction) })),
  );
  await countUse(added);
  return { noted: used.map(describeInstruction) };
}

/** The instructions for the person the agent is working on, or all of them before there is one. */
export function listMatching({ instructions, person }: AgentRequest): Instruction[] {
  return person ? instructions.filter((instruction) => appliesTo(instruction, person)) : instructions;
}
