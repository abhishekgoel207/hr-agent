import "server-only";
import { copyFileOnce, getFileInfo } from "../composio/drive-files";
import { plainReason, technicalNote } from "../composio/errors";
import { drive } from "../composio/google-services";
import { getSetting } from "../composio/settings";
import { getDb } from "../db";
import { closeAction, isStillOpen, type Action } from "../db/actions";
import { applyChanges } from "../db/apply-changes";
import { lockEmployee, readEmployee, type Transaction } from "../db/employee-record";
import { changeLetter, findLatestLetter, findLetter, findSentLetter, type SavedLetter } from "../db/letters";
import { findManager } from "../db/managers";
import { addOutbound } from "../db/outbound-emails";
import { addAgentEvent } from "../db/save-employee";
import { sendAndReport } from "../outbound/send-and-report";
import { checkLetter } from "./check-letter";
import { SETTLED, withClaim, type Outcome } from "./with-claim";

/** Approves the exact PDF that the manager saw, then sends it. Only their button calls this. */
export function approveAndSend(actionId: string): Promise<Outcome> {
  return withClaim(actionId, ["approve_letter", "approve_change"], async (action) => {
    const manager = await findManager(getSetting("MANAGER_EMAIL"));
    if (!manager) return no("Your manager record isn't there yet. Run npm run manager:create on your laptop.");
    const letter = action.letterId ? await findLetter(action.letterId) : undefined;
    if (!letter) return no("There is no letter to approve here.");

    const problem = await whyNotNow(letter);
    if (problem) return no(problem);
    const copy = await copyToFinal(letter);
    if (!copy.ok) return no(copy.reason);

    const approved = await getDb().transaction((tx) => approve(tx, action, letter.id, copy.fileId, manager.id));
    if (!approved.ok) return approved;
    return describeSending(await sendAndReport(approved.outboundId), letter.terms.fromRecord.name);
  });
}

/** Everything that could have changed since the request was made. */
async function whyNotNow(letter: SavedLetter, tx?: Transaction): Promise<string | null> {
  const [record, latest] = [await readEmployee(letter.employeeId, tx), await findLatestLetter(letter.employeeId, tx)];
  if (!record || letter.status !== "waiting_approval" || record.status !== "pending_approval") return SETTLED;
  const [reason] = checkLetter(letter, latest, record);
  return reason ? `${reason} Nothing was approved. Ask the agent for a new approval.` : null;
}

type Copied = { ok: true; fileId: string } | { ok: false; reason: string };

/** Copies the approved PDF into the final folder, and proves that both files are exactly the one in the request. */
export async function copyToFinal({ id, drivePdfFileId, pdfFingerprint, versionNo, terms }: SavedLetter): Promise<Copied> {
  const accountId = getSetting("COMPOSIO_DRIVE_ACCOUNT_ID");
  const changed = { ok: false as const, reason: "The PDF isn't the one you were asked to approve. Nothing was approved. Ask the agent for a new approval." };
  if (!drivePdfFileId || !pdfFingerprint) return changed;
  const isExact = async (fileId: string) => {
    const { sha256Checksum, trashed } = await getFileInfo(accountId, fileId);
    return !trashed && sha256Checksum === pdfFingerprint;
  };
  try {
    if (!(await isExact(drivePdfFileId))) return changed;
    const fileId = await copyFileOnce(accountId, drivePdfFileId, {
      name: `${terms.fromRecord.name} - Joining letter - Version ${versionNo}.pdf`,
      folderId: getSetting("DRIVE_FINAL_FOLDER_ID"),
      label: id,
    });
    return (await isExact(fileId)) ? { ok: true, fileId } : changed;
  } catch (error) {
    process.stderr.write(`Couldn't copy an approved letter. ${technicalNote(error)}\n`);
    return { ok: false, reason: `Nothing was approved. ${plainReason(error, drive)}` };
  }
}

async function approve(
  tx: Transaction,
  { id: actionId, employeeId }: Action,
  letterId: string,
  finalFileId: string,
  managerId: string,
): Promise<{ ok: true; outboundId: string } | { ok: false; reason: string }> {
  await lockEmployee(tx, employeeId);
  const letter = await findLetter(letterId, tx);
  if (!letter?.candidateEmail || !(await isStillOpen(tx, actionId))) return { ok: false, reason: SETTLED };
  const problem = await whyNotNow(letter, tx);
  if (problem) return { ok: false, reason: problem };

  if (letter.proposedChanges) await applyChanges(tx, employeeId, letter.proposedChanges);
  await changeLetter(tx, letterId, {
    ...{ status: "approved", approvalBasis: "manager", approvedByManagerId: managerId, approvedAt: new Date() },
    driveFinalFileId: finalFileId,
  });
  await closeAction(tx, actionId, "approved", { managerId });
  await addAgentEvent(tx, { employeeId, letterId, kind: "decision", summary: `You approved letter version ${letter.versionNo}` });
  return { ok: true, outboundId: await keepLetterEmail(tx, letter) };
}

/** Keeps the approved email. A new version goes into the same conversation as the one before. */
export async function keepLetterEmail(tx: Transaction, { id, employeeId, candidateEmail }: SavedLetter): Promise<string> {
  if (!candidateEmail) throw new Error("This letter has no email.");
  const before = await findSentLetter(employeeId, tx);
  return addOutbound(
    {
      ...{ employeeId, letterId: id, key: `letter:${id}`, purpose: "letter" },
      ...{ recipient: candidateEmail.to, subject: candidateEmail.subject, body: candidateEmail.body },
      gmailThreadId: before?.gmailThreadId,
      inReplyTo: candidateEmail.inReplyTo,
    },
    tx,
  );
}

function describeSending(result: Awaited<ReturnType<typeof sendAndReport>>, name: string): Outcome {
  if (result.state === "sent") return { ok: true, note: `Approved, and sent to ${name}.` };
  return no(`The letter is approved, but it was not sent. ${result.reason} It stays under “Waiting for you”.`);
}

function no(reason: string): { ok: false; reason: string } {
  return { ok: false, reason };
}
