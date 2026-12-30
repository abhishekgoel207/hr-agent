import "./load-env";
import { getDriveAddress } from "../lib/composio/drive";
import { preventResharing } from "../lib/composio/drive-files";
import {
  draftsFolder,
  finalFolder,
  getFolder,
  knowledgeFolder,
  templatesFolder,
  type AppFolder,
} from "../lib/composio/drive-folders";
import { plainReason, technicalNote } from "../lib/composio/errors";
import { drive } from "../lib/composio/google-services";
import { getSetting, missingSettings } from "../lib/composio/settings";
import { connectHrAccount } from "./connect-google";
import { saveSettings } from "./save-settings";
import { moveTemplates } from "./move-templates";
import { shareFolders, type Folder } from "./share-folders";
import { stop } from "./stop";

/** Connects the HR account's Drive, makes the app's folders and shares them with the manager. */
async function main() {
  const missing = missingSettings([
    "COMPOSIO_API_KEY",
    "COMPOSIO_USER_ID",
    "HR_MAILBOX_EMAIL",
    "MANAGER_EMAIL",
    "DATABASE_URL",
    "CONTEXT_DATABASE_URL",
  ]);
  if (missing.length > 0) {
    return stop(`Add ${missing.join(", ")} to .env.local, then run this again.`);
  }
  if (isSame(getSetting("MANAGER_EMAIL"), getSetting("HR_MAILBOX_EMAIL"))) {
    return stop(
      "MANAGER_EMAIL is the HR account itself. Use the Google address you open letters with.",
    );
  }

  const accountId = await connectHrAccount(drive, getDriveAddress);
  if (!accountId) return;

  const drafts = await prepareFolder(accountId, draftsFolder);
  const final = await prepareFolder(accountId, finalFolder);
  const knowledge = await prepareFolder(accountId, knowledgeFolder);
  const templates = await prepareFolder(accountId, templatesFolder, "writer");
  await preventResharing(accountId, templates.id);
  const settings = {
    COMPOSIO_DRIVE_ACCOUNT_ID: accountId,
    DRIVE_DRAFTS_FOLDER_ID: drafts.id,
    DRIVE_FINAL_FOLDER_ID: final.id,
    DRIVE_KNOWLEDGE_FOLDER_ID: knowledge.id,
    DRIVE_TEMPLATES_FOLDER_ID: templates.id,
  };
  saveSettings(settings);
  console.log(`Saved in .env.local: ${Object.keys(settings).join(", ")}.`);

  await moveTemplates(accountId, templates.id);
  await shareFolders(accountId, [drafts, final, knowledge, templates]);
}

async function prepareFolder(
  accountId: string,
  folder: AppFolder,
  role: Folder["role"] = "reader",
): Promise<Folder> {
  const { id, isNew } = await getFolder(accountId, folder);
  console.log(
    `Folder "${folder.name}": ${isNew ? "made just now" : "already there"}.`,
  );
  return { id, name: folder.name, role };
}

function isSame(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase();
}

main().catch((error) =>
  stop(`${plainReason(error, drive)} (${technicalNote(error)})`),
);
