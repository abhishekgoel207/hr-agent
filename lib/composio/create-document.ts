import "server-only";
import {
  uploadDocument,
  type NewDocument,
  type SavedDocument,
} from "./drive-upload";
import { isClearNo, plainReason, technicalNote } from "./errors";
import { drive } from "./google-services";
import { getSetting } from "./settings";
import { withTimeLimit } from "./time-limit";

export type DocumentResult =
  | ({ created: true } & SavedDocument)
  | { created: false; reason: string };

/** Creates a Google Doc in a folder of the HR account's Drive. Tries once, for up to 30 seconds. */
export async function createDocument(
  document: NewDocument,
): Promise<DocumentResult> {
  const accountId = getSetting("COMPOSIO_DRIVE_ACCOUNT_ID");

  try {
    const saved = await withTimeLimit((signal) =>
      uploadDocument(accountId, document, signal),
    );
    return { created: true, ...saved };
  } catch (error) {
    // Says what went wrong, but never includes the document or a key.
    process.stderr.write(`Couldn't create a document. ${technicalNote(error)}\n`);
    return { created: false, reason: failureReason(error) };
  }
}

function failureReason(error: unknown): string {
  const reason = plainReason(error, drive);
  if (isClearNo(error)) return reason;
  return `${reason} The document may still have been created, so check the folder in Google Drive before trying again.`;
}
