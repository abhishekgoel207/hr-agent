import "server-only";
import { createFile, type FileResult } from "./create-file";

const PLAIN_TEXT = "text/plain; charset=UTF-8";
const GOOGLE_DOC = "application/vnd.google-apps.document";

export type NewDocument = { title: string; text: string; folderId: string };
export type DocumentResult = FileResult;

/** Creates a Google Doc from a text. */
export function createDocument({
  title,
  text,
  folderId,
}: NewDocument): Promise<DocumentResult> {
  return createFile({
    name: title,
    folderId,
    content: text,
    contentType: PLAIN_TEXT,
    savedType: GOOGLE_DOC,
  });
}
