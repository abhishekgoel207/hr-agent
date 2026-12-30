import { callDrive } from "./drive";
import { callGoogle } from "./google-call";
import { drive } from "./google-services";
import { withTimeLimit } from "./time-limit";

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
export async function downloadFile(
  accountId: string,
  fileId: string,
): Promise<Uint8Array<ArrayBuffer>> {
  return withTimeLimit(async (signal) => {
    const { fileUrl } = await callGoogle(
      drive,
      accountId,
      {
        method: "GET",
        url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
        query: { alt: "media" },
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
