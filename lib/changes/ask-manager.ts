import "server-only";
import type { ApplyingPolicy, ChangeDetails } from "../approvals/action-details";
import { openAction, setStatus } from "../db/actions";
import type { EmployeeRecord, Transaction } from "../db/employee-record";
import { changeLetter, type SavedLetter } from "../db/letters";
import { searchPolicies } from "../knowledge/search-policies";
import { makeLetterPdf } from "../letters/letter-pdf";
import type { ReplyTarget } from "../replies/reply-target";
import type { ChangeRequest } from "./change-request";
import { writeNewVersionEmail } from "./new-version-email";
import { closeOpenChange } from "./open-change";
import type { Prepared } from "./prepare-version";

export type ChangeToDecide = {
  person: EmployeeRecord;
  sent: SavedLetter;
  requests: ChangeRequest[];
  replyTo: ReplyTarget;
  prepared: Prepared;
  round: number;
  /** Whether the manager already turned down something they asked for. */
  isRestDeclined: boolean;
};

/**
 * Gets everything ready that one button of the manager needs: the version, its
 * PDF and its email. Returns the step that puts it under "Waiting for you".
 */
export async function askManager(change: ChangeToDecide): Promise<(tx: Transaction) => Promise<string>> {
  const { person, sent, replyTo, prepared, round, isRestDeclined } = change;
  const [made, policies] = await Promise.all([
    prepared.ok ? makeLetterPdf(prepared.letter) : prepared,
    findApplying(change.requests, person),
  ]);
  const next = prepared.ok && made.ok && "pdf" in made ? { letter: prepared.letter, pdf: made.pdf } : null;
  const notPrepared = made.ok ? null : made.reason;
  // Without a version, none of it can be approved as it is.
  const requests = next ? change.requests : change.requests.map((one) => ({ ...one, problem: one.problem ?? notPrepared }));
  const email = next && writeNewVersionEmail({
    ...{ person, sent, requests, replyTo, next: next.letter },
    isRestDeclined: isRestDeclined || requests.some(({ problem }) => problem !== null),
  });

  return async (tx) => {
    await closeOpenChange(tx, person.id, "replaced");
    if (next && email) await changeLetter(tx, next.letter.id, { ...next.pdf, status: "waiting_approval", candidateEmail: email });
    await setStatus(tx, person.id, "pending_approval");
    return openAction(tx, {
      ...{ employeeId: person.id, letterId: next?.letter.id ?? null, actionType: "approve_change" },
      summary: `Asked for: ${requests.map(({ what }) => what).join(", ")}`,
      actionDetails: { requests, round, replyTo, notPrepared, policies } satisfies ChangeDetails,
    });
  };
}

/** Policies that say something about it. The manager can decide without them, so a failure isn't one here. */
async function findApplying(requests: ChangeRequest[], { country }: EmployeeRecord): Promise<ApplyingPolicy[]> {
  if (!country) return [];
  const topics = requests.filter(({ kind }) => kind === "exception" || kind === "other").slice(0, 3);
  const found = await Promise.all(topics.map(({ what }) => searchPolicies({ question: what, country })));
  const sections = found.flatMap((result) => (result.ok ? result.sections.slice(0, 2) : []));
  return sections
    .filter((section, index) => sections.findIndex(({ content }) => content === section.content) === index)
    .map(({ title, sectionTitle, content }) => ({ policy: title, section: sectionTitle, text: content }));
}
