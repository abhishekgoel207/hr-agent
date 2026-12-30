import "server-only";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb } from ".";
import { setStatus } from "./actions";
import type { Transaction } from "./employee-record";
import type { ProposedChanges } from "./proposed-changes";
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
  /** Terms at the end of the letter that no template or policy has. Only the manager can approve them. */
  extraTerms?: string[];
  /** Whether a second reader found no mistake in how it was filled in. */
  passedReview?: boolean;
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

type Database = Transaction | ReturnType<typeof getDb>;

type NewLetter = Pick<
  typeof letter.$inferInsert,
  "employeeId" | "versionNo" | "changeSummary" | "driveDraftFileId"
> & { terms: SavedTerms; templateUsed: TemplateUsed; proposedChanges?: ProposedChanges | null };

export type SavedLetter = Omit<typeof letter.$inferSelect, "terms" | "templateUsed"> & {
  terms: SavedTerms;
  templateUsed: TemplateUsed;
};

/** The newest version of a person's letter, or nothing. */
export async function findLatestLetter(
  employeeId: string,
  db: Database = getDb(),
): Promise<SavedLetter | undefined> {
  const [latest] = await db
    .select()
    .from(letter)
    .where(eq(letter.employeeId, employeeId))
    .orderBy(desc(letter.versionNo))
    .limit(1);
  return latest as SavedLetter | undefined;
}

/** The version that counts now. A version that was prepared but turned down doesn't. */
export async function findCurrentLetter(employeeId: string): Promise<SavedLetter | undefined> {
  const [current] = await getDb()
    .select()
    .from(letter)
    .where(and(eq(letter.employeeId, employeeId), ne(letter.status, "replaced")))
    .orderBy(desc(letter.versionNo))
    .limit(1);
  return current as SavedLetter | undefined;
}

export async function findLetter(id: string, db: Database = getDb()): Promise<SavedLetter | undefined> {
  const [found] = await db.select().from(letter).where(eq(letter.id, id));
  return found as SavedLetter | undefined;
}

/** The version that the candidate has: the last one that was sent. */
export async function findSentLetter(employeeId: string, db: Database = getDb()): Promise<SavedLetter | undefined> {
  const [found] = await db
    .select()
    .from(letter)
    .where(and(eq(letter.employeeId, employeeId), inArray(letter.status, ["sent", "accepted"])))
    .orderBy(desc(letter.versionNo))
    .limit(1);
  return found as SavedLetter | undefined;
}

/** The last version that the manager approved with the button. */
export async function findLastApprovedByManager(employeeId: string): Promise<SavedLetter | undefined> {
  const [found] = await getDb()
    .select()
    .from(letter)
    .where(and(eq(letter.employeeId, employeeId), eq(letter.approvalBasis, "manager")))
    .orderBy(desc(letter.versionNo))
    .limit(1);
  return found as SavedLetter | undefined;
}

export async function changeLetter(
  tx: Transaction,
  id: string,
  changes: Partial<Omit<typeof letter.$inferInsert, "id" | "employeeId" | "versionNo">>,
): Promise<void> {
  await tx.update(letter).set(changes).where(eq(letter.id, id));
}

/** The earlier letter no longer counts, and the person now has an offer. Returns the version number. */
export async function markLetterSent(
  tx: Transaction,
  id: string,
  employeeId: string,
  sent: { gmailMessageId: string; gmailThreadId: string },
): Promise<number> {
  await tx
    .update(letter)
    .set({ status: "replaced" })
    .where(and(eq(letter.employeeId, employeeId), eq(letter.status, "sent"), ne(letter.id, id)));
  const [{ versionNo }] = await tx
    .update(letter)
    .set({ ...sent, status: "sent", sentAt: sql`now()` })
    .where(eq(letter.id, id))
    .returning({ versionNo: letter.versionNo });
  await setStatus(tx, employeeId, "offered");
  return versionNo;
}

/** Adds a draft and marks the earlier draft as replaced. Newly added policy text gets an event of its own. */
export async function addLetter(tx: Transaction, draft: NewLetter, newPolicies: AddedPolicy[]): Promise<string> {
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
  if (newPolicies.length === 0) return id;
  await addAgentEvent(tx, {
    ...{ employeeId: draft.employeeId, letterId: id, kind: "decision" as const },
    summary: `Policy text added to letter version ${draft.versionNo}`,
    decision: newPolicies.map(describePolicy).join("; "),
    reason: draft.proposedChanges === undefined ? "The manager agreed to add these sections" : "The candidate asked for them",
    contextUsed: { policySections: newPolicies },
  });
  return id;
}

/** Such as "Leave policy, version 2: Sick leave, Public holidays". */
export function describePolicy({ title, versionNo, sections }: AddedPolicy): string {
  return `${title}, version ${versionNo}: ${sections.map((section) => section.title).join(", ")}`;
}
