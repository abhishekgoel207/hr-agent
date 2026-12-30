import "server-only";
import { downloadFile, getFileInfo, type FileInfo } from "../composio/drive-files";
import { GoogleError, plainReason, technicalNote } from "../composio/errors";
import { drive } from "../composio/google-services";
import { getSetting } from "../composio/settings";
import { WORD_FILE } from "../composio/word-type";
import { isWordFile } from "../knowledge/word-file";
import { fingerprintOf } from "./fingerprint";

/** A template as it is in Drive at this moment. It is never kept. */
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

/** Downloads a template's current content from Drive. */
export async function readTemplate({
  title,
  driveFileId,
}: {
  title: string;
  driveFileId: string;
}): Promise<ReadResult> {
  try {
    return await download(title, driveFileId);
  } catch (error) {
    // Says what went wrong, but never includes the template's text.
    process.stderr.write(`Couldn't read a template. ${technicalNote(error)}\n`);
    return { ok: false, reason: failureReason(title, error) };
  }
}

async function download(title: string, fileId: string): Promise<ReadResult> {
  const accountId = getSetting("COMPOSIO_DRIVE_ACCOUNT_ID");
  const info = await getFileInfo(accountId, fileId);
  const problem = findProblem(title, info);
  if (problem) return { ok: false, reason: problem };

  const content = await downloadFile(accountId, fileId);
  const fingerprint = fingerprintOf(content);
  if (info.sha256Checksum && info.sha256Checksum !== fingerprint) {
    return {
      ok: false,
      reason: `The template "${title}" changed while it was being read. Wait a few seconds, then try again.`,
    };
  }
  if (!(await isWordFile(content))) return { ok: false, reason: notWord(title) };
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

function findProblem(title: string, { trashed, mimeType }: FileInfo): string | null {
  if (trashed) return deleted(title);
  return mimeType === WORD_FILE ? null : notWord(title);
}

function failureReason(title: string, error: unknown): string {
  const isGone = error instanceof GoogleError && error.status === 404;
  return isGone ? deleted(title) : `The template "${title}" can't be read. ${plainReason(error, drive)}`;
}

function deleted(title: string): string {
  return `The template "${title}" was deleted from Google Drive. Restore it there, or add it again on the Knowledge page.`;
}

function notWord(title: string): string {
  return `The template "${title}" is no longer a Word file (.docx) in Google Drive. Add the Word file again on the Knowledge page.`;
}
