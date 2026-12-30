import "server-only";
import { readEmployee } from "../db/employee-record";
import { findInbound } from "../db/inbound-emails";
import { findSentLetter } from "../db/letters";
import { keepAcceptance, saveAcceptance } from "../replies/accept";
import { keepReply } from "../replies/keep-reply";
import { fetchMessage, readReply } from "../replies/read-reply";
import { wording, writeEmailBody } from "../replies/wording";
import type { LateYesDetails } from "./action-details";
import { finishPress } from "./press";
import { SETTLED, withClaim, type Outcome } from "./with-claim";

const TYPES = ["late_acceptance" as const];

/** Lets a yes count that came after the accept-by date. */
export function acceptLate(actionId: string): Promise<Outcome> {
  return withClaim(actionId, TYPES, async (action) => {
    const { replyTo, words } = action.actionDetails as LateYesDetails;
    const [person, letter, inbound] = await Promise.all([
      readEmployee(action.employeeId),
      findSentLetter(action.employeeId),
      findInbound(replyTo.inboundId),
    ]);
    if (!person || !inbound || letter?.id !== action.letterId || person.status !== "offered") return { ok: false, reason: SETTLED };
    const { text } = await readReply(await fetchMessage(inbound.gmailMessageId), person.id);
    await keepAcceptance(inbound, letter, text);

    const { startDate } = letter.terms.fromRecord;
    return finishPress(action, {
      ...{ result: "approved", note: "Accepted. The candidate got a confirmation." },
      save: async (tx) => {
        await saveAcceptance(tx, letter, `They wrote: “${words}” You let it count after the accept-by date.`);
        const body = writeEmailBody(person.firstName, [startDate ? wording.accepted(startDate) : wording.acceptedPlain]);
        return keepReply(tx, { person, letter, replyTo, body, key: `late:${action.id}`, purpose: "approved_reply", reason: "You accepted the late yes." });
      },
    });
  });
}

/** The person stays offered. Nothing is sent. */
export function notYet(actionId: string): Promise<Outcome> {
  return withClaim(actionId, TYPES, (action) => finishPress(action, { result: "more_time", note: "Not accepted. Nothing was sent." }));
}
