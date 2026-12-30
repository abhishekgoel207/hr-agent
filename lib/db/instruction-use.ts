import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from ".";
import type { Instruction } from "../instructions/instruction";
import { lockEmployee } from "./employee-record";
import { agentEvent } from "./schema";

/** What an event keeps, so that it stays readable after an instruction is removed. */
type ContextUsed = { standingInstructions?: { id: string; wording: string }[] };

/**
 * Notes on a person's latest event which instructions changed what the agent
 * did. Returns the IDs that weren't noted for this person before.
 */
export async function noteInstructionUse(
  employeeId: string,
  used: { instruction: Instruction; wording: string }[],
): Promise<string[]> {
  return getDb().transaction(async (tx) => {
    await lockEmployee(tx, employeeId);
    const events = await tx
      .select({ id: agentEvent.id, contextUsed: agentEvent.contextUsed })
      .from(agentEvent)
      .where(eq(agentEvent.employeeId, employeeId))
      .orderBy(desc(agentEvent.occurredAt));
    const noted = events.flatMap(({ contextUsed }) => (contextUsed as ContextUsed | null)?.standingInstructions ?? []);
    const added = used
      .filter(({ instruction }) => !noted.some(({ id }) => id === instruction.id))
      .map(({ instruction, wording }) => ({ id: instruction.id, wording }));
    if (added.length === 0) return [];

    const [latest] = events;
    if (latest) {
      const before = (latest.contextUsed ?? {}) as ContextUsed;
      const contextUsed = { ...before, standingInstructions: [...(before.standingInstructions ?? []), ...added] };
      await tx.update(agentEvent).set({ contextUsed }).where(eq(agentEvent.id, latest.id));
    } else {
      await tx.insert(agentEvent).values({
        ...{ employeeId, kind: "decision" as const, summary: "Followed a standing instruction" },
        contextUsed: { standingInstructions: added },
      });
    }
    return added.map(({ id }) => id);
  });
}
