import "server-only";
import { downloadFile, PDF_FILE } from "../composio/drive-files";
import { plainReason, technicalNote } from "../composio/errors";
import type { Email } from "../composio/email-message";
import { drive } from "../composio/google-services";
import { getSetting } from "../composio/settings";
import { readEmployee } from "../db/employee-record";
import { findLatestLetter, findLetter } from "../db/letters";
import type { OutboundEmail } from "../db/outbound-emails";
import { fingerprintOf } from "../letters/fingerprint";
import { whyNotRecipient } from "./recipients";

type Ready = { ok: true; attachment?: Email["attachment"] } | { ok: false; reason: string };

/** Checked right before every single email, whoever or whatever asked for it. */
export async function readyToSend(email: OutboundEmail): Promise<Ready> {
  const { purpose, recipient, employeeId } = email;
  if (purpose === "alert") {
    return recipient === getSetting("MANAGER_EMAIL") ? { ok: true } : no("An alert can only go to the manager.");
  }
  const person = await readEmployee(employeeId);
  if (!person || person.email !== recipient) return no("The address on record isn't the one this email was made for.");
  const problem = whyNotRecipient(recipient);
  if (problem) return no(problem);
  return purpose === "letter" ? readLetter(email) : { ok: true };
}

/** The exact PDF that was approved, or why it can't be sent. */
async function readLetter({ letterId, employeeId, recipient }: OutboundEmail): Promise<Ready> {
  const [letter, latest] = await Promise.all([letterId ? findLetter(letterId) : undefined, findLatestLetter(employeeId)]);
  if (!letter?.driveFinalFileId || letter.status !== "approved") return no("This letter isn't approved.");
  if (latest?.id !== letter.id) return no("There is a newer version of this letter.");
  if (letter.candidateEmail?.to !== recipient) return no("The letter was approved for another address.");
  try {
    const content = await downloadFile(getSetting("COMPOSIO_DRIVE_ACCOUNT_ID"), letter.driveFinalFileId);
    if (fingerprintOf(content) !== letter.pdfFingerprint) return no("The PDF in the final folder isn't the one that was approved.");
    return {
      ok: true,
      attachment: { name: `Joining letter - ${letter.terms.fromRecord.name}.pdf`, type: PDF_FILE, content },
    };
  } catch (error) {
    process.stderr.write(`Couldn't read an approved letter. ${technicalNote(error)}\n`);
    return no(`The approved PDF can't be read. ${plainReason(error, drive)}`);
  }
}

function no(reason: string): Ready {
  return { ok: false, reason };
}
