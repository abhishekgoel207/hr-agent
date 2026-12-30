import "server-only";
import { closeSendProblem } from "../db/actions";
import type { Transaction } from "../db/employee-record";
import { markLetterSent } from "../db/letters";
import type { OutboundEmail } from "../db/outbound-emails";
import { addAgentEvent } from "../db/save-employee";

/** What a sent email changes. It runs in the same transaction that marks the email as sent. */
export async function recordSent(
  tx: Transaction,
  { id, purpose, employeeId, letterId, subject, contextUsed }: OutboundEmail,
  sent: { gmailMessageId: string; gmailThreadId: string },
): Promise<void> {
  await closeSendProblem(tx, id);
  if (purpose === "letter" && letterId) {
    const versionNo = await markLetterSent(tx, letterId, employeeId, sent);
    return addAgentEvent(tx, {
      ...{ employeeId, letterId, kind: "letter_sent" },
      summary: `Letter version ${versionNo} was sent to the candidate`,
      contextUsed: { outboundId: id },
    });
  }
  if (purpose === "alert") return;
  await addAgentEvent(tx, {
    ...{ employeeId, letterId, kind: "email_sent" },
    summary: `Replied to the candidate: “${subject}”`,
    reason: contextUsed?.reason,
    contextUsed: { outboundId: id, policies: contextUsed?.policies ?? [] },
  });
}
