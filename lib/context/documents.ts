import "server-only";
import { and, desc, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import { getContextDb } from ".";
import { document, documentChunk } from "./schema";

type NewRow = typeof document.$inferInsert;

/** Documents that share all four are versions of the same document. */
export type DocumentIdentity = Pick<
  NewRow,
  "title" | "kind" | "country" | "employmentType"
>;

/** One row of the list on the Knowledge page. */
export type DocumentRow = Awaited<ReturnType<typeof listDocuments>>[number];

/** Every version of every document, newest first. Templates that aren't confirmed yet have their own table. */
export async function listDocuments() {
  return getContextDb()
    .select({
      id: document.id,
      title: document.title,
      kind: document.kind,
      country: document.country,
      employmentType: document.employmentType,
      versionNo: document.versionNo,
      isActive: document.isActive,
      indexStatus: document.indexStatus,
      driveFileId: document.driveFileId,
      createdAt: document.createdAt,
      // A long section is stored as several pieces, but counts once.
      sectionCount: sql<number>`count(distinct coalesce(${documentChunk.sectionTitle}, '')) filter (where ${documentChunk.id} is not null)::int`,
    })
    .from(document)
    .leftJoin(documentChunk, eq(documentChunk.documentId, document.id))
    .where(or(eq(document.kind, "policy"), isNotNull(document.confirmedAt)))
    .groupBy(document.id)
    .orderBy(desc(document.createdAt));
}

/** The newest version number of a document, or 0 if it was never uploaded. */
export async function findLatestVersion(
  identity: DocumentIdentity,
): Promise<number> {
  const [latest] = await getContextDb()
    .select({ versionNo: document.versionNo })
    .from(document)
    .where(isSameDocument(identity))
    .orderBy(desc(document.versionNo))
    .limit(1);
  return latest?.versionNo ?? 0;
}

/** Adds a policy that isn't in use yet. Returns its ID. */
export async function addWaitingPolicy(
  policy: Omit<NewRow, "isActive" | "indexStatus">,
): Promise<string> {
  const [{ id }] = await getContextDb()
    .insert(document)
    .values({ ...policy, isActive: false, indexStatus: "waiting" })
    .returning({ id: document.id });
  return id;
}

/** Marks a policy that couldn't be read or embedded. The version in use stays in use. */
export async function markFailed(documentId: string): Promise<void> {
  await getContextDb()
    .update(document)
    .set({ indexStatus: "failed" })
    .where(eq(document.id, documentId));
}

/** Whether two rows are versions of the same document. Capital letters in the title don't matter. */
export function isSameDocument(identity: DocumentIdentity) {
  const { title, kind, country, employmentType } = identity;
  return and(
    sql`lower(${document.title}) = lower(${title})`,
    eq(document.kind, kind),
    eq(document.country, country),
    employmentType
      ? eq(document.employmentType, employmentType)
      : isNull(document.employmentType),
  );
}
