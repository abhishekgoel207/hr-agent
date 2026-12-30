import "server-only";
import { and, eq } from "drizzle-orm";
import type { ChangeDetails } from "../approvals/action-details";
import { closeActionsFor, listOpenActionsFor, type Action, type ActionResult } from "../db/actions";
import type { Transaction } from "../db/employee-record";
import { findPendingRequests } from "../db/reply-events";
import { letter } from "../db/schema";
import type { ChangeRequest } from "./change-request";

export type OpenChange = {
  /** The item under "Waiting for you", unless we still wait for the candidate's answer. */
  action: Action | null;
  requests: ChangeRequest[];
};

/** What a person asked for and hasn't got an answer to. */
export async function findOpenChange(employeeId: string): Promise<OpenChange | null> {
  const action = (await listOpenActionsFor(employeeId)).find(({ actionType }) => actionType === "approve_change");
  if (action) return { action, requests: (action.actionDetails as ChangeDetails).requests };
  const requests = await findPendingRequests(employeeId);
  return requests.length > 0 ? { action: null, requests } : null;
}

/** Closes the request, and the version that was prepared for it can't be approved any more. */
export async function closeOpenChange(tx: Transaction, employeeId: string, result: ActionResult): Promise<void> {
  await closeActionsFor(tx, employeeId, ["approve_change"], result);
  await tx
    .update(letter)
    .set({ status: "replaced" })
    .where(and(eq(letter.employeeId, employeeId), eq(letter.status, "waiting_approval")));
}
