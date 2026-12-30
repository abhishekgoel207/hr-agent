import { eq } from "drizzle-orm";
import { getFileInfo, moveFile, preventResharing } from "../lib/composio/drive-files";
import { getContextDb } from "../lib/context";
import { document } from "../lib/context/schema";

/** Moves templates that were uploaded before they had their own folder. */
export async function moveTemplates(accountId: string, folderId: string) {
  const db = getContextDb();
  const templates = await db
    .select({ title: document.title, fileId: document.driveFileId })
    .from(document)
    .where(eq(document.kind, "template"))
    .finally(() => db.$client.end());

  let moved = 0;
  for (const { fileId } of templates) {
    const { parents = [] } = await getFileInfo(accountId, fileId);
    if (parents.includes(folderId)) continue;
    await moveFile(accountId, fileId, { from: parents, to: folderId });
    await preventResharing(accountId, fileId);
    moved += 1;
  }
  console.log(`Templates moved to their folder: ${moved}.`);
}
