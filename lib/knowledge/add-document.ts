import "server-only";
import { saveOriginal } from "../composio/save-original";
import { addTemplate } from "../context/activate-document";
import {
  addWaitingPolicy,
  findLatestVersion,
  markFailed,
} from "../context/documents";
import { databaseCode } from "../postgres/errors";
import { indexPolicy } from "./index-policy";
import type { UploadDetails } from "./upload-details";
import type { UploadEvent } from "./upload-rules";

type Report = (event: UploadEvent) => void;

/** Keeps the original in Drive, then adds the document as a new version. Reports each step. */
export async function addDocument(
  details: UploadDetails,
  content: Uint8Array<ArrayBuffer>,
  report: Report,
): Promise<void> {
  const { title, kind, country, employmentType } = details;
  const identity = { title, kind, country, employmentType };

  const latestVersion = await findLatestVersion(identity);
  if (latestVersion !== details.confirmedVersion) {
    return report({ type: "confirm", latestVersion });
  }

  report({ type: "step", text: "Saving the original in Google Drive…" });
  const original = await saveOriginal(details.fileName, content);
  if (!original.created) {
    return report({ type: "failed", reason: original.reason });
  }

  const versionNo = latestVersion + 1;
  const row = { ...identity, versionNo, driveFileId: original.fileId };
  if (kind === "template") {
    await addTemplate(row);
    return report({ type: "done", versionNo });
  }

  const documentId = await addWaitingPolicy(row);
  const result = await tryToIndex(documentId, identity, content, report);
  report(result.ok ? { type: "done", versionNo } : { type: "failed", reason: result.reason });
}

/** Marks the policy as failed if anything goes wrong, so it never stays on "Waiting". */
async function tryToIndex(
  documentId: string,
  identity: Parameters<typeof indexPolicy>[1],
  content: Uint8Array,
  report: Report,
) {
  try {
    const result = await indexPolicy(documentId, identity, content, (text) =>
      report({ type: "step", text }),
    );
    if (!result.ok) await markFailed(documentId);
    return result;
  } catch (error) {
    process.stderr.write(`Couldn't save a policy (${databaseCode(error)}).\n`);
    await markFailed(documentId);
    return { ok: false as const, reason: "The database didn't save its sections." };
  }
}
