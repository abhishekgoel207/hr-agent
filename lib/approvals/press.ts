import "server-only";
import { getSetting } from "../composio/settings";
import { getDb } from "../db";
import { closeAction, isStillOpen, type Action, type ActionResult } from "../db/actions";
import { lockEmployee, type Transaction } from "../db/employee-record";
import { findManager } from "../db/managers";
import { sendAndReport } from "../outbound/send-and-report";
import { SETTLED, type Outcome } from "./with-claim";

type Press = {
  result: ActionResult;
  comment?: string;
  /** Everything that is saved together with closing the item. Returns the email to send, if any. */
  save?: (tx: Transaction) => Promise<string | void>;
  note: string;
};

/** Closes an item and saves what the button means in one step, then sends the email. Works once. */
export async function finishPress({ id, employeeId }: Action, { result, comment, save, note }: Press): Promise<Outcome> {
  const manager = await findManager(getSetting("MANAGER_EMAIL"));
  const saved = await getDb().transaction(async (tx) => {
    await lockEmployee(tx, employeeId);
    if (!(await isStillOpen(tx, id))) return null;
    await closeAction(tx, id, result, { managerId: manager?.id, comment });
    return { emailId: await save?.(tx) };
  });
  if (!saved) return { ok: false, reason: SETTLED };
  if (!saved.emailId) return { ok: true, note };
  const sent = await sendAndReport(saved.emailId);
  return sent.state === "sent"
    ? { ok: true, note }
    : { ok: false, reason: `Your decision is saved, but the email was not sent. ${sent.reason} It is under “Waiting for you”.` };
}
