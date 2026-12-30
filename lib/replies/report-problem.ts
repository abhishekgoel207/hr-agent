import "server-only";
import type { ProblemDetails } from "../approvals/action-details";
import { getDb } from "../db";
import { listOpenActionsFor, openAction } from "../db/actions";
import { lockEmployee } from "../db/employee-record";
import { alertManager } from "../outbound/alert-manager";

/** Shows the manager something about an email that only they can sort out. Once for each email. */
export async function reportProblem(employeeId: string, inboundId: string, summary: string, reason: string): Promise<void> {
  const isNew = await getDb().transaction(async (tx) => {
    await lockEmployee(tx, employeeId);
    const open = await listOpenActionsFor(employeeId, tx);
    if (open.some(({ actionType, actionDetails }) => actionType === "fix_problem" && (actionDetails as ProblemDetails).inboundId === inboundId)) return false;
    const actionDetails: ProblemDetails = { inboundId };
    await openAction(tx, { employeeId, summary, reason, actionDetails, actionType: "fix_problem" });
    return true;
  });
  if (isNew) await alertManager({ employeeId, key: `problem:${inboundId}`, subject: summary, lines: [`${summary}. ${reason}`] });
}
