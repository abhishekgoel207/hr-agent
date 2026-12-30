import "server-only";
import { getSetting } from "../composio/settings";
import { getDb } from "../db";
import { closeAction, isStillOpen, setStatus } from "../db/actions";
import { lockEmployee } from "../db/employee-record";
import { changeLetter } from "../db/letters";
import { findManager } from "../db/managers";
import { SETTLED, withClaim, type Outcome } from "./with-claim";

/** Sends a first letter back to a draft, with what the manager wants changed. */
export function askForChanges(actionId: string, comment: string): Promise<Outcome> {
  return withClaim(actionId, ["approve_letter"], async ({ employeeId, letterId }) => {
    const manager = await findManager(getSetting("MANAGER_EMAIL"));
    const isDone = await getDb().transaction(async (tx) => {
      await lockEmployee(tx, employeeId);
      if (!letterId || !(await isStillOpen(tx, actionId))) return false;
      await changeLetter(tx, letterId, { status: "draft" });
      await setStatus(tx, employeeId, "draft");
      await closeAction(tx, actionId, "changes_requested", { managerId: manager?.id, comment });
      return true;
    });
    return isDone ? { ok: true, note: "Your comment is saved." } : { ok: false, reason: SETTLED };
  });
}
