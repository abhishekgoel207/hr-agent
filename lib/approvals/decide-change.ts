import "server-only";
import { askManager } from "../changes/ask-manager";
import { isForAgent } from "../changes/change-request";
import { closeOpenChange } from "../changes/open-change";
import { prepareVersion } from "../changes/prepare-version";
import { readDecision } from "../changes/read-decision";
import { prepareToSendAlone } from "../changes/send-alone";
import { setStatus, type Action } from "../db/actions";
import { readEmployee, type Transaction } from "../db/employee-record";
import { findSentLetter } from "../db/letters";
import { addAgentEvent } from "../db/save-employee";
import { keepReply } from "../replies/keep-reply";
import { wording, writeEmailBody } from "../replies/wording";
import type { ChangeDetails } from "./action-details";
import { finishPress } from "./press";
import { SETTLED, withClaim, type Outcome } from "./with-claim";

const TYPES = ["approve_change" as const];

/** Tells the candidate kindly that the offer stands. What the agent may add alone, they still get. */
export function declineChange(actionId: string): Promise<Outcome> {
  return withClaim(actionId, TYPES, async (action) => {
    const read = await readChange(action);
    if (!read) return { ok: false, reason: SETTLED };
    const { person, sent, details } = read;
    const alone = await tryToSendRest(read);
    if (alone) {
      return finishPress(action, {
        ...{ result: "declined", note: "Declined. The candidate got a new version with only the part that needs no approval." },
        save: alone,
      });
    }
    return finishPress(action, {
      result: "declined",
      note: "Declined. The agent told the candidate kindly that the offer stands.",
      save: async (tx) => {
        await closeOpenChange(tx, person.id, "declined");
        await setStatus(tx, person.id, "offered");
        await addAgentEvent(tx, { employeeId: person.id, letterId: sent.id, kind: "decision", summary: "You declined the requested change" });
        const paragraphs = [wording.standsAsIs(sent.terms.fromRecord.acceptBy ?? "")];
        return keepReply(tx, {
          ...{ person, letter: sent, replyTo: details.replyTo, key: `decline:${action.id}`, purpose: "approved_reply" },
          ...{ body: writeEmailBody(person.firstName, paragraphs), reason: "You declined the requested change." },
        });
      },
    });
  });
}

/** Prepares a new version from the manager's own suggestion, and asks again. The comment itself is never sent. */
export function suggestInstead(actionId: string, comment: string): Promise<Outcome> {
  return withClaim(actionId, TYPES, async (action) => {
    const read = await readChange(action);
    if (!read) return { ok: false, reason: SETTLED };
    const { person, sent, details } = read;
    const decision = await readDecision(comment, details.requests, person);
    if (!decision.ok) return decision;

    const { requests, isRestDeclined } = decision;
    const prepared = await prepareVersion(person, sent, requests);
    if (!prepared.ok) return { ok: false, reason: `The agent couldn't prepare this. ${prepared.reason}` };
    const { replyTo, round } = details;
    const save = await askManager({ person, sent, requests, replyTo, prepared, round, isRestDeclined });
    return finishPress(action, {
      ...{ result: "changes_requested", comment, note: "A new version is ready for your approval." },
      save: async (tx) => void (await save(tx)),
    });
  });
}

type Change = NonNullable<Awaited<ReturnType<typeof readChange>>>;

async function readChange({ employeeId, actionDetails }: Action) {
  const [person, sent] = await Promise.all([readEmployee(employeeId), findSentLetter(employeeId)]);
  if (!person || person.status !== "pending_approval" || sent?.status !== "sent") return null;
  return { person, sent, details: actionDetails as ChangeDetails };
}

/** The part of a mixed request that needs no approval, as a finished version, or nothing. */
async function tryToSendRest({ person, sent, details }: Change): Promise<((tx: Transaction) => Promise<string>) | null> {
  const requests = details.requests.filter(isForAgent);
  if (requests.length === 0) return null;
  const prepared = await prepareVersion(person, sent, requests);
  if (!prepared.ok) return null;
  const { replyTo } = details;
  const alone = await prepareToSendAlone({ person, sent, letter: prepared.letter, requests, replyTo, isRestDeclined: true });
  return alone.ok ? alone.save : null;
}
