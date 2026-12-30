import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { getDb } from ".";
import type { ChangeRequest } from "../changes/change-request";
import type { Transaction } from "./employee-record";
import { agentEvent } from "./schema";

/** What is kept about a reply, next to a summary in one line. Never the reply itself. */
export type ReplyEventDetails = {
  threadId: string;
  asksForChange: boolean;
  /** Requests that wait for the candidate's answer to our question. */
  pendingRequests: ChangeRequest[];
};

type NewReplyEvent = { employeeId: string; letterId: string; gmailMessageId: string; summary: string; decision: string; details: ReplyEventDetails };

const isReply = eq(agentEvent.kind, "candidate_reply");

/** Saves that a reply was handled. Returns false if it already was. */
export async function addReplyEvent(tx: Transaction, { gmailMessageId, details, ...event }: NewReplyEvent): Promise<boolean> {
  const rows = await tx
    .insert(agentEvent)
    .values({ ...event, kind: "candidate_reply", messageRef: gmailMessageId, contextUsed: details })
    .onConflictDoNothing({ target: agentEvent.messageRef })
    .returning({ id: agentEvent.id });
  return rows.length > 0;
}

export async function isReplyHandled(gmailMessageId: string): Promise<boolean> {
  const [row] = await getDb().select({ id: agentEvent.id }).from(agentEvent).where(eq(agentEvent.messageRef, gmailMessageId));
  return row !== undefined;
}

export async function findPendingRequests(employeeId: string): Promise<ChangeRequest[]> {
  const [row] = await getDb()
    .select({ details: agentEvent.contextUsed })
    .from(agentEvent)
    .where(and(isReply, eq(agentEvent.employeeId, employeeId)))
    .orderBy(desc(agentEvent.occurredAt))
    .limit(1);
  return (row?.details as ReplyEventDetails | undefined)?.pendingRequests ?? [];
}

/** How many of this person's emails asked for changes. */
export async function countRounds(employeeId: string): Promise<number> {
  const [{ total }] = await getDb()
    .select({ total: count() })
    .from(agentEvent)
    .where(and(isReply, eq(agentEvent.employeeId, employeeId), sql`${agentEvent.contextUsed}->>'asksForChange' = 'true'`));
  return total;
}
