import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from ".";
import type { Transaction } from "./employee-record";
import { addAgentEvent } from "./save-employee";
import type { Answer } from "../letters/answers";
import type { LetterTerms } from "../letters/record-values";
import { letter } from "./schema";

/** The exact details in a letter, and where they came from. */
export type SavedTerms = {
  fromRecord: LetterTerms;
  givenByManager: Answer[];
  letterDate: string;
  /** What the manager was asked to look at. */
  pleaseCheck: string[];
};

/** Which template a letter was made from, and exactly which version of it. */
export type TemplateUsed = {
  documentId: string;
  title: string;
  letterType: string | null;
  whyChosen: string;
  driveFileId: string;
  driveRevisionId: string | null;
  lastEdited: string;
  fingerprint: string;
};

type NewLetter = Pick<
  typeof letter.$inferInsert,
  "employeeId" | "versionNo" | "changeSummary" | "driveDraftFileId"
> & { terms: SavedTerms; templateUsed: TemplateUsed };

export type SavedLetter = Omit<typeof letter.$inferSelect, "terms" | "templateUsed"> & {
  terms: SavedTerms;
  templateUsed: TemplateUsed;
};

/** The newest version of a person's letter, or nothing. */
export async function findLatestLetter(
  employeeId: string,
): Promise<SavedLetter | undefined> {
  const [latest] = await getDb()
    .select()
    .from(letter)
    .where(eq(letter.employeeId, employeeId))
    .orderBy(desc(letter.versionNo))
    .limit(1);
  return latest as SavedLetter | undefined;
}

/** Adds a draft and marks the earlier draft as replaced. */
export async function addLetter(tx: Transaction, draft: NewLetter): Promise<void> {
  await tx
    .update(letter)
    .set({ status: "replaced" })
    .where(and(eq(letter.employeeId, draft.employeeId), eq(letter.status, "draft")));
  const [{ id }] = await tx.insert(letter).values(draft).returning({ id: letter.id });
  await addAgentEvent(tx, {
    employeeId: draft.employeeId,
    letterId: id,
    kind: "letter_drafted",
    summary: `Letter version ${draft.versionNo} drafted`,
    decision: `Template: ${draft.templateUsed.title}`,
    reason: draft.templateUsed.whyChosen,
  });
}
