import { callDrive } from "./drive";
import { readText } from "./read-text";

const FOLDER_TYPE = "application/vnd.google-apps.folder";

/** The name of a hidden label that only this app can read. */
const LABEL = "hrAgentFolder";

/** A folder for letters. Its hidden label finds it again, even if someone renames it. */
export type LetterFolder = { name: string; label: string };

export const draftsFolder: LetterFolder = {
  name: "Offer letters - drafts",
  label: "drafts",
};

export const finalFolder: LetterFolder = {
  name: "Offer letters - final",
  label: "final",
};

/** Finds the folder that the app made earlier, or makes it. Returns its ID. */
export async function getFolder(
  accountId: string,
  folder: LetterFolder,
): Promise<{ id: string; isNew: boolean }> {
  const existingId = await findFolder(accountId, folder);
  if (existingId) return { id: existingId, isNew: false };
  return { id: await createFolder(accountId, folder), isNew: true };
}

async function findFolder(
  accountId: string,
  { label }: LetterFolder,
): Promise<string | undefined> {
  const found = await callDrive(accountId, {
    method: "GET",
    path: "files",
    query: {
      q: `appProperties has { key='${LABEL}' and value='${label}' } and trashed = false`,
      orderBy: "createdTime",
      fields: "files(id)",
    },
  });
  const { files = [] } = found as { files?: { id: string }[] };
  return files[0]?.id;
}

async function createFolder(
  accountId: string,
  { name, label }: LetterFolder,
): Promise<string> {
  const folder = await callDrive(accountId, {
    method: "POST",
    path: "files",
    query: { fields: "id" },
    body: { name, mimeType: FOLDER_TYPE, appProperties: { [LABEL]: label } },
  });
  return readText(folder, "id");
}
