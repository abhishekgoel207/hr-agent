import "server-only";
import { createFile, type FileResult } from "./create-file";
import { getSetting } from "./settings";

const WORD_FILE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Keeps an uploaded Word file in the knowledge folder, exactly as it is. */
export function saveOriginal(
  fileName: string,
  content: Uint8Array<ArrayBuffer>,
): Promise<FileResult> {
  return createFile({
    name: fileName,
    folderId: getSetting("DRIVE_KNOWLEDGE_FOLDER_ID"),
    content,
    contentType: WORD_FILE,
    savedType: WORD_FILE,
  });
}
