import "server-only";
import { createFile } from "../composio/create-file";
import { getSetting } from "../composio/settings";
import { setStatus } from "../db/actions";
import type { Transaction } from "../db/employee-record";
import type { InboundEmail } from "../db/inbound-emails";
import { changeLetter, findSentLetter, type SavedLetter } from "../db/letters";
import { addAgentEvent } from "../db/save-employee";
import { longMoment } from "../today";

/** Marks the letter and the person as accepted. Refuses if a newer letter went out in the meantime. */
export async function saveAcceptance(tx: Transaction, letter: SavedLetter, reason: string): Promise<void> {
  const now = await findSentLetter(letter.employeeId, tx);
  if (now?.id !== letter.id || now.status !== "sent") throw new Error("The letter changed while a reply was handled.");
  await changeLetter(tx, letter.id, { status: "accepted", acceptedAt: new Date() });
  await setStatus(tx, letter.employeeId, "accepted");
  await addAgentEvent(tx, {
    ...{ employeeId: letter.employeeId, letterId: letter.id, kind: "status_change", reason },
    summary: `Letter version ${letter.versionNo} was accepted`,
  });
}

/** Keeps a copy of the reply next to the approved letter. It goes straight to Google. */
export async function keepAcceptance({ sender, sentAt, gmailMessageId }: InboundEmail, letter: SavedLetter, text: string) {
  const { name } = letter.terms.fromRecord;
  const lines = [
    `Acceptance of the joining letter, version ${letter.versionNo}`,
    `From: ${name} <${sender}>`,
    `Sent: ${longMoment(sentAt.toISOString())} (Pacific time)`,
    `Gmail message: ${gmailMessageId}`,
    "",
    text,
  ];
  const file = await createFile({
    name: `${name} - Acceptance of version ${letter.versionNo}.txt`,
    folderId: getSetting("DRIVE_FINAL_FOLDER_ID"),
    ...{ content: lines.join("\n"), contentType: "text/plain", savedType: "text/plain", writersCanShare: false },
  });
  if (!file.created) throw new Error("The acceptance couldn't be kept in Google Drive.");
}
