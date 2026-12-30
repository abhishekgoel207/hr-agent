import "server-only";
import { removeInstruction, saveInstruction } from "../context/instructions";
import { MAX_INSTRUCTIONS } from "./instruction";
import { dropProposal, findProposal } from "./proposals";

/** Each returns why it didn't work, or null when it did. */

export async function saveProposal(proposalId: string): Promise<string | null> {
  const proposal = findProposal(proposalId);
  if (!proposal) return "This proposal has expired. Ask the agent to propose it again.";
  // Dropped first, so that pressing Save twice can't save it twice.
  dropProposal(proposalId);
  const isSaved = await saveInstruction(proposal.text, proposal.replacedIds);
  return isSaved ? null : `There are already ${MAX_INSTRUCTIONS} standing instructions. Remove some, then ask the agent again.`;
}

export async function turnDownProposal(proposalId: string): Promise<string | null> {
  dropProposal(proposalId);
  return null;
}

export async function forgetInstruction(id: string): Promise<string | null> {
  await removeInstruction(id);
  return null;
}
