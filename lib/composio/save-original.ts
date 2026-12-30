import "server-only";
import type { DocumentKind } from "../context/schema";
import { createFile, type FileResult } from "./create-file";
import { getSetting } from "./settings";
import { WORD_FILE } from "./word-type";

const folderSettings = {
  policy: "DRIVE_KNOWLEDGE_FOLDER_ID",
  template: "DRIVE_TEMPLATES_FOLDER_ID",
} as const;

/** Keeps an uploaded Word file in the folder for its kind, exactly as it is. */
export function saveOriginal(
  kind: DocumentKind,
  fileName: string,
  content: Uint8Array<ArrayBuffer>,
): Promise<FileResult> {
  return createFile({
    name: fileName,
    folderId: getSetting(folderSettings[kind]),
    content,
    contentType: WORD_FILE,
    savedType: WORD_FILE,
    writersCanShare: false,
  });
}
