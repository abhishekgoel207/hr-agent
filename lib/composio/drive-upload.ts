import { GoogleError } from "./errors";
import { callGoogle } from "./google-call";
import { drive } from "./google-services";
import { readText } from "./read-text";

const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
const GOOGLE_DOC = "application/vnd.google-apps.document";
const PLAIN_TEXT = "text/plain; charset=UTF-8";

export type NewDocument = { title: string; text: string; folderId: string };
export type SavedDocument = { fileId: string; link: string };

/**
 * Makes a Google Doc in two steps. Composio opens the upload, so it only sees
 * the title and the folder. The text then goes straight to Google, because
 * Composio keeps a copy of what passes through it. One upload makes one file.
 */
export async function uploadDocument(
  accountId: string,
  document: NewDocument,
  signal: AbortSignal,
): Promise<SavedDocument> {
  const address = await openUpload(accountId, document, signal);
  return sendText(address, document.text, signal);
}

/** Returns the address that the text must go to. Nothing is in Drive yet. */
async function openUpload(
  accountId: string,
  { title, folderId }: NewDocument,
  signal: AbortSignal,
): Promise<string> {
  const { headers } = await callGoogle(
    drive,
    accountId,
    {
      method: "POST",
      url: UPLOAD_URL,
      query: { uploadType: "resumable", fields: "id,webViewLink" },
      headers: { "X-Upload-Content-Type": PLAIN_TEXT },
      body: { name: title, mimeType: GOOGLE_DOC, parents: [folderId] },
    },
    signal,
  );
  const address = readText(headers, "location");
  if (!address.startsWith(`${UPLOAD_URL}?`)) {
    throw new Error("The upload address doesn't lead to Google Drive.");
  }
  return address;
}

async function sendText(
  address: string,
  text: string,
  signal: AbortSignal,
): Promise<SavedDocument> {
  const response = await fetch(address, {
    method: "PUT",
    headers: { "Content-Type": PLAIN_TEXT },
    body: text,
    redirect: "error",
    signal,
  });
  const file: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new GoogleError(drive.name, response.status, file);
  return { fileId: readText(file, "id"), link: readText(file, "webViewLink") };
}
