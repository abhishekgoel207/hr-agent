import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from ".";
import type { Transaction } from "./employee-record";
import { addAgentEvent } from "./save-employee";
import type { Answer } from "../letters/answers";
import type { Place } from "../letters/places";
import type { LetterTerms } from "../letters/record-values";
import type { AddedPolicy } from "../policies/open-policy";
import { letter } from "./schema";

/** The exact details in a letter, and where they came from. */
export type SavedTerms = {
  fromRecord: LetterTerms;
  givenByManager: Answer[];
  letterDate: string;
  /** What the manager was asked to look at. */
  pleaseCheck: string[];
  /** What was filled in where, so that a new version fills the same template in the same way. */
  places?: Place[];
  /** Policy text at the end of the letter. */
  policies?: AddedPolicy[];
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

/** Adds a draft and marks the earlier draft as replaced. Newly added policy text gets an event of its own. */
export async function addLetter(tx: Transaction, draft: NewLetter, newPolicies: AddedPolicy[]): Promise<void> {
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
  if (newPolicies.length === 0) return;
  await addAgentEvent(tx, {
    ...{ employeeId: draft.employeeId, letterId: id, kind: "decision" as const },
    summary: `Policy text added to letter version ${draft.versionNo}`,
    decision: newPolicies.map(describePolicy).join("; "),
    reason: "The manager agreed to add these sections",
    contextUsed: { policySections: newPolicies },
  });
}

/** Such as "Leave policy, version 2: Sick leave, Public holidays". */
export function describePolicy({ title, versionNo, sections }: AddedPolicy): string {
  return `${title}, version ${versionNo}: ${sections.map((section) => section.title).join(", ")}`;
}
