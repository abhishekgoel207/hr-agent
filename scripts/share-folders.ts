import {
  listPeople,
  shareWithViewer,
  type Person,
} from "../lib/composio/drive-sharing";
import { isClearNo, technicalNote } from "../lib/composio/errors";
import { getSetting } from "../lib/composio/settings";
import { askForYes } from "./ask";
import { stop } from "./stop";

type Folder = { id: string; name: string };
type FolderWithPeople = Folder & { people: Person[] };

/** Lets the manager read the folders, after asking. Skips folders the manager can already open. */
export async function shareFolders(accountId: string, folders: Folder[]) {
  const withPeople = await Promise.all(
    folders.map(async (folder) => ({
      ...folder,
      people: await listPeople(accountId, folder.id),
    })),
  );
  warnAboutOthers(withPeople);

  const manager = getSetting("MANAGER_EMAIL");
  const unshared = withPeople.filter(({ people }) => !people.some(isManager));
  if (unshared.length === 0) {
    return console.log(`Already shared with ${manager}.`);
  }
  if (!(await mayShare(unshared, manager))) {
    return stop("Not shared. Run this again when you want to share them.");
  }
  await shareEach(accountId, unshared, manager);
}

function mayShare(folders: Folder[], manager: string): Promise<boolean> {
  console.log(`
Ready to share with this address:
  ${manager}
Folders: ${folders.map(({ name }) => name).join(", ")}
They can read what's inside, but not change it. Nobody else gets access, and there is no public link.`);
  return askForYes('Type "yes" to share, or press Enter to stop: ');
}

async function shareEach(accountId: string, folders: Folder[], manager: string) {
  try {
    for (const { id } of folders) await shareWithViewer(accountId, id, manager);
    console.log(`Shared with ${manager}.`);
  } catch (error) {
    if (!isClearNo(error)) throw error;
    stop(
      `Google Drive wouldn't share with ${manager}. MANAGER_EMAIL must be the address of a Google account. (${technicalNote(error)})`,
    );
  }
}

/** Names any access that this command didn't give, because only the manager should have it. */
function warnAboutOthers(folders: FolderWithPeople[]) {
  const others = folders.flatMap(({ name, people }) =>
    people
      .filter((person) => !isManager(person) || person.role !== "reader")
      .map(({ who, role }) => `  ${name}: ${who} (${role})`),
  );
  if (others.length === 0) return;
  console.log(`
This access didn't come from this command:
${others.join("\n")}
To change it, use the folder's Share button in Google Drive.`);
}

function isManager({ who }: Person): boolean {
  return who.toLowerCase() === getSetting("MANAGER_EMAIL").toLowerCase();
}
