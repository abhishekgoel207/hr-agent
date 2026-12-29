import "server-only";
import { uploadFile, type NewFile, type SavedFile } from "./drive-upload";
import { isClearNo, plainReason, technicalNote } from "./errors";
import { drive } from "./google-services";
import { getSetting } from "./settings";
import { withTimeLimit } from "./time-limit";

export type FileResult =
  | ({ created: true } & SavedFile)
  | { created: false; reason: string };

/** Saves a file in the HR account's Drive. Tries once, for up to 30 seconds. */
export async function createFile(file: NewFile): Promise<FileResult> {
  const accountId = getSetting("COMPOSIO_DRIVE_ACCOUNT_ID");

  try {
    const saved = await withTimeLimit((signal) =>
      uploadFile(accountId, file, signal),
    );
    return { created: true, ...saved };
  } catch (error) {
    // Says what went wrong, but never includes the content or a key.
    process.stderr.write(`Couldn't save a file. ${technicalNote(error)}\n`);
    return { created: false, reason: failureReason(error) };
  }
}

function failureReason(error: unknown): string {
  const reason = plainReason(error, drive);
  if (isClearNo(error)) return reason;
  return `${reason} The document may still have been created, so check the folder in Google Drive before trying again.`;
}
