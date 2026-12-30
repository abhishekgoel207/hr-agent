import "server-only";
import { createFile, type FileResult } from "./create-file";
import { getSetting } from "./settings";
import { WORD_FILE } from "./word-type";

/** Saves a filled letter in the drafts folder. Google turns the Word file into a Google Doc. */
export function createLetterFile(
  name: string,
  content: Uint8Array<ArrayBuffer>,
): Promise<FileResult> {
  return createFile({
    name,
    folderId: getSetting("DRIVE_DRAFTS_FOLDER_ID"),
    content,
    contentType: WORD_FILE,
    savedType: "application/vnd.google-apps.document",
  });
}
