import { GoogleError } from "./errors";
import { callGoogle } from "./google-call";
import { drive } from "./google-services";
import { readText } from "./read-text";

const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

export type NewFile = {
  name: string;
  folderId: string;
  content: string | Uint8Array<ArrayBuffer>;
  /** What the content is, such as "text/plain". */
  contentType: string;
  /** What Drive keeps it as. The same type as the content keeps it unchanged. */
  savedType: string;
  /** False stops people who can edit the file from sharing it with others. */
  writersCanShare?: boolean;
};
export type SavedFile = { fileId: string; link: string };

/**
 * Saves a file in two steps. Composio opens the upload, so it only sees the
 * name and the folder. The content then goes straight to Google, because
 * Composio keeps a copy of what passes through it. One upload makes one file.
 */
export async function uploadFile(
  accountId: string,
  file: NewFile,
  signal: AbortSignal,
): Promise<SavedFile> {
  const address = await openUpload(accountId, file, signal);
  return sendContent(address, file, signal);
}

/** Returns the address that the content must go to. Nothing is in Drive yet. */
async function openUpload(
  accountId: string,
  { name, folderId, contentType, savedType, writersCanShare }: NewFile,
  signal: AbortSignal,
): Promise<string> {
  const { headers } = await callGoogle(
    drive,
    accountId,
    {
      method: "POST",
      url: UPLOAD_URL,
      query: { uploadType: "resumable", fields: "id,webViewLink" },
      headers: { "X-Upload-Content-Type": contentType },
      body: { name, mimeType: savedType, parents: [folderId], writersCanShare },
    },
    signal,
  );
  const address = readText(headers, "location");
  if (!address.startsWith(`${UPLOAD_URL}?`)) {
    throw new Error("The upload address doesn't lead to Google Drive.");
  }
  return address;
}

async function sendContent(
  address: string,
  { content, contentType }: NewFile,
  signal: AbortSignal,
): Promise<SavedFile> {
  const response = await fetch(address, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: content,
    redirect: "error",
    signal,
  });
  const file: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new GoogleError(drive.name, response.status, file);
  return { fileId: readText(file, "id"), link: readText(file, "webViewLink") };
}
