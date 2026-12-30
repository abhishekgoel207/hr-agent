import "server-only";
import { and, asc, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from ".";
import type { Transaction } from "./employee-record";
import { agentEvent, employee } from "./schema";

type Database = Transaction | ReturnType<typeof getDb>;
type Row = typeof agentEvent.$inferSelect;
export type ActionType = NonNullable<Row["actionType"]>;
export type ActionResult = NonNullable<Row["actionResult"]>;

/** A question that only the manager can settle. It is open until it has a result. */
export type Action = Row & { actionType: ActionType };

const isOpen = and(eq(agentEvent.actionNeeded, true), isNull(agentEvent.actionResult));

/** A press that never finished, for example because the app restarted, stops counting after this. */
const CLAIM_LASTS = sql`now() - interval '5 minutes'`;

type NewAction = Pick<typeof agentEvent.$inferInsert, "employeeId" | "letterId" | "summary" | "decision" | "reason" | "contextUsed"> & {
  actionType: ActionType;
  actionDetails: object;
};

/** Adds an item under "Waiting for you". */
export async function openAction(tx: Transaction, action: NewAction): Promise<string> {
  const [{ id }] = await tx
    .insert(agentEvent)
    .values({ ...action, kind: action.actionType === "fix_problem" ? "problem" : "decision", actionNeeded: true })
    .returning({ id: agentEvent.id });
  return id;
}

/** Everything that waits for the manager, oldest first. */
export async function listOpenActions(): Promise<Action[]> {
  const rows = await getDb().select().from(agentEvent).where(isOpen).orderBy(asc(agentEvent.occurredAt));
  return rows as Action[];
}

export async function listOpenActionsFor(employeeId: string, db: Database = getDb()): Promise<Action[]> {
  const rows = await db.select().from(agentEvent).where(and(isOpen, eq(agentEvent.employeeId, employeeId))).orderBy(asc(agentEvent.occurredAt));
  return rows as Action[];
}

/** Whether an item is still open. Asked again right before anything is saved. */
export async function isStillOpen(tx: Transaction, id: string): Promise<boolean> {
  const [row] = await tx.select({ id: agentEvent.id }).from(agentEvent).where(and(isOpen, eq(agentEvent.id, id))).for("update");
  return row !== undefined;
}

export async function closeAction(
  tx: Transaction,
  id: string,
  result: ActionResult,
  { managerId, comment }: { managerId?: string; comment?: string } = {},
): Promise<void> {
  await tx
    .update(agentEvent)
    .set({ actionResult: result, actionByManagerId: managerId, actionComment: comment, actionAt: new Date() })
    .where(and(isOpen, eq(agentEvent.id, id)));
}

/** Closes what a newer event has settled. */
export async function closeActionsFor(
  tx: Transaction,
  employeeId: string,
  types: ActionType[],
  result: ActionResult,
): Promise<void> {
  await tx
    .update(agentEvent)
    .set({ actionResult: result, actionAt: new Date() })
    .where(and(isOpen, eq(agentEvent.employeeId, employeeId), inArray(agentEvent.actionType, types)));
}

const isAbout = (outboundId: string) =>
  and(isOpen, eq(agentEvent.actionType, "fix_problem"), sql`${agentEvent.actionDetails}->>'outboundId' = ${outboundId}`);

/** Shows the manager that an email didn't go out. One item for each email, with the latest reason. */
export async function openSendProblem(
  { id, employeeId, letterId }: { id: string; employeeId: string; letterId: string | null },
  summary: string,
  reason: string,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${id}))`);
    const [open] = await tx.update(agentEvent).set({ summary, reason }).where(isAbout(id)).returning({ id: agentEvent.id });
    if (open) return;
    await openAction(tx, { employeeId, letterId, summary, reason, actionType: "fix_problem", actionDetails: { outboundId: id } });
  });
}

export async function closeSendProblem(tx: Transaction, outboundId: string): Promise<void> {
  await tx.update(agentEvent).set({ actionResult: "done", actionAt: new Date() }).where(isAbout(outboundId));
}

export async function setActionDetails(id: string, actionDetails: object, db: Database = getDb()) {
  await db.update(agentEvent).set({ actionDetails }).where(eq(agentEvent.id, id));
}

/** Takes an open item for one press of a button. Returns nothing if it is settled or being handled. */
export async function claimAction(id: string): Promise<Action | undefined> {
  const [row] = await getDb()
    .update(agentEvent)
    .set({ actionClaimedAt: sql`now()` })
    .where(and(isOpen, eq(agentEvent.id, id), or(isNull(agentEvent.actionClaimedAt), lt(agentEvent.actionClaimedAt, CLAIM_LASTS))))
    .returning();
  return row as Action | undefined;
}

export async function releaseAction(id: string): Promise<void> {
  await getDb().update(agentEvent).set({ actionClaimedAt: null }).where(and(isOpen, eq(agentEvent.id, id)));
}

export async function isActionOpen(id: string): Promise<boolean> {
  const [row] = await getDb().select({ id: agentEvent.id }).from(agentEvent).where(and(isOpen, eq(agentEvent.id, id)));
  return row !== undefined;
}

/** The latest things that happened with one person, newest first. */
export async function listEvents(employeeId: string, limit: number) {
  return getDb()
    .select()
    .from(agentEvent)
    .where(eq(agentEvent.employeeId, employeeId))
    .orderBy(desc(agentEvent.occurredAt), desc(agentEvent.createdAt))
    .limit(limit);
}

/** What the manager last asked to change in a letter that went back to a draft. */
export async function findChangeComment(letterId: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ comment: agentEvent.actionComment })
    .from(agentEvent)
    .where(and(eq(agentEvent.letterId, letterId), eq(agentEvent.actionResult, "changes_requested")))
    .orderBy(desc(agentEvent.actionAt))
    .limit(1);
  return row?.comment ?? null;
}

export async function setStatus(tx: Transaction, id: string, status: typeof employee.$inferSelect.status): Promise<void> {
  await tx.update(employee).set({ status }).where(eq(employee.id, id));
}
