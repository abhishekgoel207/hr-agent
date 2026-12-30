"use server";

import { z } from "zod";
import { findProblem } from "@/lib/find-problem";
import {
  forgetInstruction,
  saveProposal,
  turnDownProposal,
} from "@/lib/instructions/change-instructions";
import { databaseCode } from "@/lib/postgres/errors";

/** Why a change didn't work, or null when it did. */
export type InstructionResult = { reason: string | null };

/** Only the manager's Save button calls this. The agent has no way to. */
export async function saveInstructionProposal(proposalId: string): Promise<InstructionResult> {
  return change(proposalId, saveProposal);
}

export async function dismissInstructionProposal(proposalId: string): Promise<InstructionResult> {
  return change(proposalId, turnDownProposal);
}

export async function removeStandingInstruction(id: string): Promise<InstructionResult> {
  return change(id, forgetInstruction);
}

async function change(
  id: string,
  work: (id: string) => Promise<string | null>,
): Promise<InstructionResult> {
  const problem = await findProblem(["CONTEXT_DATABASE_URL"]);
  if (problem) return { reason: problem };
  if (!z.uuid().safeParse(id).success) return { reason: "Reload the page and try again." };
  try {
    return { reason: await work(id) };
  } catch (error) {
    process.stderr.write(`Couldn't change a standing instruction (${databaseCode(error)}).\n`);
    return { reason: "The database didn't answer. Try again." };
  }
}
