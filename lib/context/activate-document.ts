import "server-only";
import { and, eq } from "drizzle-orm";
import { getContextDb } from ".";
import { isSameDocument, type DocumentIdentity } from "./documents";
import { document, documentChunk } from "./schema";

type Transaction = Parameters<
  Parameters<ReturnType<typeof getContextDb>["transaction"]>[0]
>[0];

export type NewChunk = Omit<
  typeof documentChunk.$inferInsert,
  "documentId" | "chunkNo" | "country"
>;

/** Each embedding is long, so this keeps one insert well inside the time limit. */
const ROWS_PER_INSERT = 50;

/** Saves all pieces of a policy and puts it in use, in one step. If anything fails, nothing changes. */
export async function activatePolicy(
  documentId: string,
  identity: DocumentIdentity,
  chunks: NewChunk[],
): Promise<void> {
  const rows = chunks.map((chunk, index) => ({
    ...chunk,
    documentId,
    chunkNo: index + 1,
    country: identity.country,
  }));

  await getContextDb().transaction(async (tx) => {
    for (let start = 0; start < rows.length; start += ROWS_PER_INSERT) {
      await tx
        .insert(documentChunk)
        .values(rows.slice(start, start + ROWS_PER_INSERT));
    }
    await retireOthers(tx, identity);
    await tx
      .update(document)
      .set({ indexStatus: "ready", isActive: true })
      .where(eq(document.id, documentId));
  });
}

/** Adds a template and puts it in use. Templates are never embedded. */
export async function addTemplate(
  template: Omit<typeof document.$inferInsert, "isActive" | "indexStatus">,
): Promise<void> {
  await getContextDb().transaction(async (tx) => {
    await retireOthers(tx, template);
    await tx
      .insert(document)
      .values({ ...template, isActive: true, indexStatus: "not_needed" });
  });
}

/** Takes the version in use out of use. */
async function retireOthers(tx: Transaction, identity: DocumentIdentity) {
  await tx
    .update(document)
    .set({ isActive: false })
    .where(and(isSameDocument(identity), eq(document.isActive, true)));
}
