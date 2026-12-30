import "server-only";
import { getDb } from "../db";
import { listOpenActionsFor, openAction, setStatus } from "../db/actions";
import { lockEmployee, readEmployee } from "../db/employee-record";
import { changeLetter, findLatestLetter, findLetter } from "../db/letters";
import { toOnboardingRecord } from "../agent/missing-details";
import { makeLetterPdf } from "../letters/letter-pdf";
import { alertManager } from "../outbound/alert-manager";
import { checkLetterEmail } from "../outbound/check-letter-email";
import type { LetterRequest } from "./action-details";
import { checkLetter } from "./check-letter";

type NewRequest = LetterRequest & {
  employeeId: string;
  versionNo: number;
  email: { subject: string; body: string };
};

export type RequestResult =
  | { ok: true; name: string; alertProblem: string | null }
  | { ok: false; reasons: string[] };

/** Puts one exact version, with its PDF and its email, in front of the manager. */
export async function requestApproval(request: NewRequest): Promise<RequestResult> {
  const { employeeId, versionNo, summary, unusual } = request;
  const [record, latest] = await Promise.all([readEmployee(employeeId), findLatestLetter(employeeId)]);
  if (!record) return refuse("There is nobody with this ID.");
  if (!latest) return refuse("There is no letter yet. Draft one first.");
  if (latest.status === "waiting_approval") return refuse("This letter is already waiting for the manager's approval.");
  if (record.status !== "draft" || latest.status !== "draft") {
    return refuse(`Only a draft can be sent for approval, and this letter is "${latest.status}".`);
  }
  const { missing } = toOnboardingRecord(record, latest);
  const reasons = [
    ...(latest.versionNo === versionNo ? [] : [`Version ${versionNo} isn't the latest. The latest is version ${latest.versionNo}.`]),
    ...(missing.length > 0 ? [`These details are still missing: ${missing.join(", ")}.`] : []),
    ...checkLetter(latest, latest, record),
    ...checkLetterEmail(request.email, latest.terms.fromRecord).map((problem) => `The email isn't right yet. ${problem}`),
  ];
  if (reasons.length > 0) return { ok: false, reasons };

  const made = await makeLetterPdf(latest);
  if (!made.ok) return refuse(made.reason);
  const { subject, body } = request.email;
  const eventId = await getDb().transaction(async (tx) => {
    await lockEmployee(tx, employeeId);
    const [now, letter, open] = [await readEmployee(employeeId, tx), await findLetter(latest.id, tx), await listOpenActionsFor(employeeId, tx)];
    const isUnchanged = JSON.stringify(now) === JSON.stringify(record) && letter?.status === "draft";
    if (!isUnchanged || open.some(({ actionType }) => actionType === "approve_letter")) return null;

    await changeLetter(tx, latest.id, {
      ...made.pdf,
      status: "waiting_approval",
      candidateEmail: { to: record.email ?? "", subject: subject.trim(), body: body.trim() },
    });
    await setStatus(tx, employeeId, "pending_approval");
    return openAction(tx, {
      ...{ employeeId, letterId: latest.id, actionType: "approve_letter" },
      summary: `Letter version ${versionNo} is waiting for your approval`,
      actionDetails: { summary, unusual } satisfies LetterRequest,
    });
  });
  if (!eventId) return refuse("Something about this person changed at the same moment. Read the record and try again.");

  const { name, acceptBy } = latest.terms.fromRecord;
  const alert = await alertManager({
    ...{ employeeId, key: eventId },
    subject: `Please approve: ${name}, letter version ${versionNo}`,
    lines: [`The joining letter for ${name}, version ${versionNo}, is ready for your approval.`, `They must accept it by ${acceptBy}.`],
  });
  return { ok: true, name, alertProblem: alert.state === "sent" ? null : alert.reason };
}

function refuse(reason: string): RequestResult {
  return { ok: false, reasons: [reason] };
}
