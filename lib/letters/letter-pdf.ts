import "server-only";
import { createFile } from "../composio/create-file";
import { exportPdf, PDF_FILE } from "../composio/drive-files";
import { plainReason, technicalNote } from "../composio/errors";
import { drive } from "../composio/google-services";
import { getSetting } from "../composio/settings";
import type { SavedLetter } from "../db/letters";
import { fingerprintOf } from "./fingerprint";

export type LetterPdf = { drivePdfFileId: string; pdfFingerprint: string };
type PdfResult = { ok: true; pdf: LetterPdf } | { ok: false; reason: string };

/** Makes the one PDF of a draft that is approved and sent, and keeps it in the drafts folder. */
export async function makeLetterPdf({ versionNo, terms, driveDraftFileId }: SavedLetter): Promise<PdfResult> {
  let content: Uint8Array<ArrayBuffer>;
  try {
    content = await exportPdf(getSetting("COMPOSIO_DRIVE_ACCOUNT_ID"), driveDraftFileId);
  } catch (error) {
    process.stderr.write(`Couldn't make a PDF. ${technicalNote(error)}\n`);
    return { ok: false, reason: `The PDF couldn't be made. ${plainReason(error, drive)}` };
  }
  if (Buffer.from(content.slice(0, 5)).toString() !== "%PDF-") {
    return { ok: false, reason: "Google Drive sent back something that isn't a PDF. Try again." };
  }
  const file = await createFile({
    name: `${terms.fromRecord.name} - Joining letter - Version ${versionNo}.pdf`,
    folderId: getSetting("DRIVE_DRAFTS_FOLDER_ID"),
    ...{ content, contentType: PDF_FILE, savedType: PDF_FILE, writersCanShare: false },
  });
  if (!file.created) return { ok: false, reason: file.reason };
  return { ok: true, pdf: { drivePdfFileId: file.fileId, pdfFingerprint: fingerprintOf(content) } };
}
