import "server-only";
import { randomUUID } from "node:crypto";
import type { InstructionText } from "./instruction";

/** How long the Save button works. */
const OPEN_FOR_MS = 60 * 60 * 1000;

export type Proposal = { text: InstructionText; replacedIds: string[]; madeAt: number };

// Kept on globalThis so that a reload while you develop keeps it. A restart
// forgets it, which is safe: the manager asks again.
const shared = globalThis as typeof globalThis & { instructionProposals?: Map<string, Proposal> };

/**
 * Keeps a checked instruction until the manager presses Save. The browser only
 * gets its ID, so the wording that was checked is the wording that is saved.
 */
export function keepProposal(text: InstructionText, replacedIds: string[]): string {
  const proposals = (shared.instructionProposals ??= new Map());
  for (const [id, { madeAt }] of proposals) {
    if (Date.now() - madeAt > OPEN_FOR_MS) proposals.delete(id);
  }
  const id = randomUUID();
  proposals.set(id, { text, replacedIds, madeAt: Date.now() });
  return id;
}

export function findProposal(id: string): Proposal | undefined {
  const proposal = shared.instructionProposals?.get(id);
  return proposal && Date.now() - proposal.madeAt <= OPEN_FOR_MS ? proposal : undefined;
}

/** Forgets a proposal once it is saved or turned down. */
export function dropProposal(id: string) {
  shared.instructionProposals?.delete(id);
}
