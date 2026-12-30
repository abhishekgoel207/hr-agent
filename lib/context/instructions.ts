import "server-only";
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { getContextDb } from ".";
import { MAX_INSTRUCTIONS, type Instruction, type InstructionText } from "../instructions/instruction";
import { memory } from "./schema";

const isInstruction = eq(memory.kind, "standing_instruction");

const columns = {
  id: memory.id,
  country: memory.country,
  employmentType: memory.employmentType,
  pattern: memory.pattern,
  suggestedAction: memory.suggestedAction,
};

export type InstructionRow = Awaited<ReturnType<typeof listInstructionRows>>[number];

/** The manager's standing instructions, oldest first. */
export async function listInstructions(): Promise<Instruction[]> {
  return getContextDb().select(columns).from(memory).where(isInstruction).orderBy(asc(memory.createdAt));
}

/** The same, with when each was saved and how often it was used. */
export async function listInstructionRows() {
  return getContextDb()
    .select({ ...columns, timesApplied: memory.timesApplied, createdAt: memory.createdAt })
    .from(memory)
    .where(isInstruction)
    .orderBy(asc(memory.createdAt));
}

/** Saves an instruction, and removes those it replaces. Says no when there are too many. */
export async function saveInstruction(text: InstructionText, replacedIds: string[]): Promise<boolean> {
  return getContextDb().transaction(async (tx) => {
    // Two saves at once can't both take the last free place.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('standing_instructions'))`);
    if (replacedIds.length > 0) {
      await tx.delete(memory).where(and(isInstruction, inArray(memory.id, replacedIds)));
    }
    const [{ total }] = await tx.select({ total: count() }).from(memory).where(isInstruction);
    if (total >= MAX_INSTRUCTIONS) {
      tx.rollback();
    }
    await tx.insert(memory).values({ ...text, kind: "standing_instruction", managerView: "approved" });
    return true;
  }).catch((error: unknown) => {
    if (error instanceof Error && error.name === "TransactionRollbackError") return false;
    throw error;
  });
}

export async function removeInstruction(id: string): Promise<void> {
  await getContextDb().delete(memory).where(and(isInstruction, eq(memory.id, id)));
}

export async function countUse(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await getContextDb()
    .update(memory)
    .set({ timesApplied: sql`${memory.timesApplied} + 1`, lastSeenAt: new Date() })
    .where(and(isInstruction, inArray(memory.id, ids)));
}
