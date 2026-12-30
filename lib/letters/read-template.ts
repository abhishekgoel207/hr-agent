import "server-only";
import { downloadFile, getFileInfo, type FileInfo } from "../composio/drive-files";
import { GoogleError, plainReason, technicalNote } from "../composio/errors";
import { drive } from "../composio/google-services";
import { getSetting } from "../composio/settings";
import { WORD_FILE } from "../composio/word-type";
import type { DocumentKind } from "../context/schema";
import { isWordFile } from "../knowledge/word-file";
import { fingerprintOf } from "./fingerprint";

/** A Word file as it is in Drive at this moment. It is never kept. */
export type CurrentTemplate = {
  content: Uint8Array;
  revisionId: string | null;
  lastEdited: string;
  /** Changes whenever anything in the file changes. */
  fingerprint: string;
};

type ReadResult =
  | { ok: true; template: CurrentTemplate }
  | { ok: false; reason: string };

/** Downloads the current content of a template or a policy from Drive. */
export async function readTemplate(
  { title, driveFileId }: { title: string; driveFileId: string },
  kind: DocumentKind = "template",
): Promise<ReadResult> {
  const name = `${kind} "${title}"`;
  try {
    return await download(name, driveFileId);
  } catch (error) {
    // Says what went wrong, but never includes the document's text.
    process.stderr.write(`Couldn't read a ${kind}. ${technicalNote(error)}\n`);
    return { ok: false, reason: failureReason(name, error) };
  }
}

async function download(name: string, fileId: string): Promise<ReadResult> {
  const accountId = getSetting("COMPOSIO_DRIVE_ACCOUNT_ID");
  const info = await getFileInfo(accountId, fileId);
  const problem = findProblem(name, info);
  if (problem) return { ok: false, reason: problem };

  const content = await downloadFile(accountId, fileId);
  const fingerprint = fingerprintOf(content);
  if (info.sha256Checksum && info.sha256Checksum !== fingerprint) {
    return {
      ok: false,
      reason: `The ${name} changed while it was being read. Wait a few seconds, then try again.`,
    };
  }
  if (!(await isWordFile(content))) return { ok: false, reason: notWord(name) };
  return {
    ok: true,
    template: {
      content,
      revisionId: info.headRevisionId ?? null,
      lastEdited: info.modifiedTime,
      fingerprint,
    },
  };
}

function findProblem(name: string, { trashed, mimeType }: FileInfo): string | null {
  if (trashed) return deleted(name);
  return mimeType === WORD_FILE ? null : notWord(name);
}

function failureReason(name: string, error: unknown): string {
  const isGone = error instanceof GoogleError && error.status === 404;
  return isGone ? deleted(name) : `The ${name} can't be read. ${plainReason(error, drive)}`;
}

function deleted(name: string): string {
  return `The ${name} was deleted from Google Drive. Restore it there, or add it again on the Knowledge page.`;
}

function notWord(name: string): string {
  return `The ${name} is no longer a Word file (.docx) in Google Drive. Add the Word file again on the Knowledge page.`;
}
