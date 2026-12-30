import "server-only";
import { and, count, desc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { getDb } from ".";
import type { Transaction } from "./employee-record";
import { outboundEmail } from "./schema";

export type OutboundEmail = typeof outboundEmail.$inferSelect;
type NewEmail = Pick<
  typeof outboundEmail.$inferInsert,
  "employeeId" | "letterId" | "key" | "purpose" | "recipient" | "subject" | "body" | "gmailThreadId" | "inReplyTo" | "contextUsed"
>;
type Database = Transaction | ReturnType<typeof getDb>;

/** Keeps an email that is about to be sent. The same key gives back the first one. */
export async function addOutbound(email: NewEmail, db: Database = getDb()): Promise<string> {
  await db.insert(outboundEmail).values(email).onConflictDoNothing({ target: outboundEmail.key });
  const [{ id }] = await db.select({ id: outboundEmail.id }).from(outboundEmail).where(eq(outboundEmail.key, email.key));
  return id;
}

export async function findOutbound(id: string, db: Database = getDb()): Promise<OutboundEmail | undefined> {
  const [row] = await db.select().from(outboundEmail).where(eq(outboundEmail.id, id));
  return row as OutboundEmail | undefined;
}

export async function findOutboundByKey(key: string): Promise<OutboundEmail | undefined> {
  const [row] = await getDb().select().from(outboundEmail).where(eq(outboundEmail.key, key));
  return row as OutboundEmail | undefined;
}

/** Marks an email as being sent. Only one caller can get it, so only one can send it. */
export async function claimOutbound(id: string): Promise<OutboundEmail | undefined> {
  const [row] = await getDb()
    .update(outboundEmail)
    .set({ state: "sending", startedAt: sql`now()` })
    .where(and(eq(outboundEmail.id, id), inArray(outboundEmail.state, ["ready", "failed"])))
    .returning();
  return row as OutboundEmail | undefined;
}

export async function setOutboundState(id: string, state: "ready" | "failed" | "unclear"): Promise<void> {
  // One that turned out to be sent stays sent.
  await getDb()
    .update(outboundEmail)
    .set({ state })
    .where(and(eq(outboundEmail.id, id), inArray(outboundEmail.state, ["ready", "sending", "failed", "unclear"])));
}

export async function markOutboundSent(
  tx: Transaction,
  id: string,
  sent: { gmailMessageId: string; gmailThreadId: string },
): Promise<boolean> {
  const rows = await tx
    .update(outboundEmail)
    .set({ ...sent, state: "sent", sentAt: sql`now()` })
    .where(and(eq(outboundEmail.id, id), inArray(outboundEmail.state, ["sending", "unclear"])))
    .returning({ id: outboundEmail.id });
  return rows.length > 0;
}

export async function saveMessageIdHeader(id: string, messageIdHeader: string): Promise<void> {
  await getDb().update(outboundEmail).set({ messageIdHeader }).where(eq(outboundEmail.id, id));
}

/** Emails that were started but never finished, for example because the app restarted. */
export async function listStuckOutbound(): Promise<OutboundEmail[]> {
  return getDb()
    .select()
    .from(outboundEmail)
    .where(and(inArray(outboundEmail.state, ["ready", "sending"]), lt(outboundEmail.updatedAt, sql`now() - interval '3 minutes'`)));
}

/** How many emails the agent sent this person by itself in the last 24 hours. */
export async function countAutomatic(employeeId: string): Promise<number> {
  const [{ total }] = await getDb()
    .select({ total: count() })
    .from(outboundEmail)
    .where(
      and(
        eq(outboundEmail.employeeId, employeeId),
        eq(outboundEmail.purpose, "automatic_reply"),
        gt(outboundEmail.createdAt, sql`now() - interval '24 hours'`),
      ),
    );
  return total;
}

/** Everything sent to a candidate, newest first. */
export async function listSentTo(employeeId: string): Promise<OutboundEmail[]> {
  return getDb()
    .select()
    .from(outboundEmail)
    .where(and(eq(outboundEmail.employeeId, employeeId), eq(outboundEmail.state, "sent"), inArray(outboundEmail.purpose, ["letter", "automatic_reply", "approved_reply"])))
    .orderBy(desc(outboundEmail.sentAt));
}
