import { callDrive } from "./drive";
import { callGoogle } from "./google-call";
import { drive } from "./google-services";
import { readText } from "./read-text";
import { withTimeLimit } from "./time-limit";

export const PDF_FILE = "application/pdf";

/** What Drive knows about a file right now. Only Word files and the like have the last two. */
export type FileInfo = {
  name: string;
  mimeType: string;
  trashed: boolean;
  modifiedTime: string;
  parents?: string[];
  headRevisionId?: string;
  sha256Checksum?: string;
};

export async function getFileInfo(accountId: string, fileId: string): Promise<FileInfo> {
  const info = await callDrive(accountId, {
    method: "GET",
    path: `files/${encodeURIComponent(fileId)}`,
    query: {
      fields:
        "name,mimeType,trashed,modifiedTime,parents,headRevisionId,sha256Checksum",
    },
  });
  return info as FileInfo;
}

/** Downloads a file. Composio fetches it and hands over a link that soon expires. */
export function downloadFile(accountId: string, fileId: string): Promise<Uint8Array<ArrayBuffer>> {
  return fetchContent(accountId, `files/${encodeURIComponent(fileId)}`, { alt: "media" });
}

/** Has Drive make a PDF of a Google Doc. This too comes through Composio, because Drive offers no other way. */
export function exportPdf(accountId: string, fileId: string): Promise<Uint8Array<ArrayBuffer>> {
  return fetchContent(accountId, `files/${encodeURIComponent(fileId)}/export`, { mimeType: PDF_FILE });
}

async function fetchContent(
  accountId: string,
  path: string,
  query: Record<string, string>,
): Promise<Uint8Array<ArrayBuffer>> {
  return withTimeLimit(async (signal) => {
    const { fileUrl } = await callGoogle(
      drive,
      accountId,
      {
        method: "GET",
        url: `https://www.googleapis.com/drive/v3/${path}`,
        query,
      },
      signal,
    );
    if (!fileUrl?.startsWith("https://")) throw new Error("No file came back.");

    const response = await fetch(fileUrl, { signal });
    if (!response.ok) throw new Error(`The download failed (${response.status}).`);
    return new Uint8Array(await response.arrayBuffer());
  });
}

/** Moves a file into another folder. Its ID and links stay the same. */
export async function moveFile(
  accountId: string,
  fileId: string,
  { from, to }: { from: string[]; to: string },
): Promise<void> {
  await callDrive(accountId, {
    method: "PATCH",
    path: `files/${encodeURIComponent(fileId)}`,
    query: { addParents: to, removeParents: from.join(","), fields: "id" },
    body: {},
  });
}

/** Stops people who can edit a file or folder from sharing it with others. */
export async function preventResharing(accountId: string, fileId: string): Promise<void> {
  await callDrive(accountId, {
    method: "PATCH",
    path: `files/${encodeURIComponent(fileId)}`,
    query: { fields: "id" },
    body: { writersCanShare: false },
  });
}

/**
 * Copies a file inside Drive, so its content never leaves Google. The label
 * finds the copy again, so a second try doesn't make another one.
 */
export async function copyFileOnce(
  accountId: string,
  fileId: string,
  { name, folderId, label }: { name: string; folderId: string; label: string },
): Promise<string> {
  const found = (await callDrive(accountId, {
    method: "GET",
    path: "files",
    query: {
      q: `appProperties has { key='hrAgentCopy' and value='${label}' } and '${folderId}' in parents and trashed = false`,
      fields: "files(id)",
      pageSize: "1",
    },
  })) as { files?: { id: string }[] };
  if (found.files?.[0]) return found.files[0].id;

  const copy = await callDrive(accountId, {
    method: "POST",
    path: `files/${encodeURIComponent(fileId)}/copy`,
    query: { fields: "id" },
    body: { name, parents: [folderId], appProperties: { hrAgentCopy: label } },
  });
  return readText(copy, "id");
}
