import "server-only";
import { copyToFinal, keepLetterEmail } from "../approvals/approve-letter";
import { checkLetter } from "../approvals/check-letter";
import { setStatus } from "../db/actions";
import { applyChanges } from "../db/apply-changes";
import type { EmployeeRecord, Transaction } from "../db/employee-record";
import { changeLetter, describePolicy, findLastApprovedByManager, type SavedLetter } from "../db/letters";
import { addAgentEvent } from "../db/save-employee";
import { makeLetterPdf } from "../letters/letter-pdf";
import type { ReplyTarget } from "../replies/reply-target";
import type { ChangeRequest } from "./change-request";
import { writeNewVersionEmail } from "./new-version-email";
import { closeOpenChange } from "./open-change";
import { isNameOnly, whyManagerDecides } from "./who-decides";

type Change = {
  person: EmployeeRecord;
  sent: SavedLetter;
  letter: SavedLetter;
  requests: ChangeRequest[];
  replyTo: ReplyTarget;
  isRestDeclined: boolean;
};

/** The step that approves and keeps the version, or why the manager must decide after all. */
type Ready = { ok: true; save: (tx: Transaction) => Promise<string> } | { ok: false; reasons: string[] };

/** Gets a version ready that needs no button, because it only adds existing policy text or corrects a name's spelling. */
export async function prepareToSendAlone({ person, sent, letter, requests, replyTo, isRestDeclined }: Change): Promise<Ready> {
  const reasons = [
    ...whyManagerDecides(await findLastApprovedByManager(person.id), letter),
    ...(isNameOnly(letter, person) ? [] : ["It changes details on the record."]),
    ...checkLetter(letter, letter, person),
  ];
  if (reasons.length > 0) return { ok: false, reasons };

  const made = await makeLetterPdf(letter);
  if (!made.ok) throw new Error("The PDF couldn't be made.");
  const candidateEmail = writeNewVersionEmail({ person, sent, next: letter, requests, replyTo, isRestDeclined });
  const ready = { ...letter, ...made.pdf, candidateEmail };
  const copy = await copyToFinal(ready);
  if (!copy.ok) throw new Error("The letter couldn't be saved in the final folder.");

  return {
    ok: true,
    save: async (tx) => {
      await closeOpenChange(tx, person.id, "replaced");
      await changeLetter(tx, letter.id, {
        ...made.pdf,
        ...{ candidateEmail, status: "approved", approvalBasis: "existing_policy", approvedAt: new Date(), driveFinalFileId: copy.fileId },
      });
      await applyChanges(tx, person.id, letter.proposedChanges ?? {});
      // Sending it sets the person back to "offered".
      await setStatus(tx, person.id, "change_requested");
      await addAgentEvent(tx, {
        ...{ employeeId: person.id, letterId: letter.id, kind: "decision" },
        summary: `The agent made letter version ${letter.versionNo} without asking you`,
        decision: requests.map(({ requested }) => requested).join("; "),
        reason: "It only adds existing policy text or corrects the spelling of the name.",
        contextUsed: { policySections: (letter.terms.policies ?? []).map(describePolicy), notes: letter.terms.pleaseCheck },
      });
      return keepLetterEmail(tx, ready);
    },
  };
}
