import "server-only";
import { and, asc, desc, eq, exists, isNotNull, isNull, lt, not, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from ".";
import { databaseCode } from "../postgres/errors";
import type { Transaction } from "./employee-record";
import { employee, inboundEmail, letter, outboundEmail } from "./schema";

export type InboundEmail = typeof inboundEmail.$inferSelect;
export type NewInbound = Pick<typeof inboundEmail.$inferInsert, "gmailMessageId" | "gmailThreadId" | "sender" | "sentAt">;

export const MAX_TRIES = 3;

/** An email that was being handled when the app stopped is taken up again after this. */
const isStale = lt(inboundEmail.startedAt, sql`now() - interval '10 minutes'`);

/** Saves an email we were told about. Saving the same one again changes nothing. */
export async function saveInbound(email: NewInbound): Promise<void> {
  try {
    await getDb().insert(inboundEmail).values(email).onConflictDoNothing({ target: inboundEmail.gmailMessageId });
  } catch (error) {
    // The original error repeats the sender, so only its code is passed on.
    throw new Error(`The database didn't save it (${databaseCode(error)}).`);
  }
}

export async function listKnownIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await getDb()
    .select({ id: inboundEmail.gmailMessageId })
    .from(inboundEmail)
    .where(sql`${inboundEmail.gmailMessageId} in ${ids}`);
  return new Set(rows.map(({ id }) => id));
}

/**
 * Takes the next email to handle, in the order they were sent. While one email
 * of a person is being handled, their next one waits.
 */
export async function claimInbound(): Promise<InboundEmail | undefined> {
  return getDb().transaction(async (tx) => {
    // Only one caller at a time chooses, so two can't take emails of the same person.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('inbound_email'))`);
    const other = alias(inboundEmail, "other");
    const isPersonBusy = exists(
      tx
        .select({ id: other.id })
        .from(other)
        .where(and(eq(other.sender, inboundEmail.sender), eq(other.state, "working"), sql`${other.startedAt} >= now() - interval '10 minutes'`)),
    );
    const [next] = await tx
      .select({ id: inboundEmail.id })
      .from(inboundEmail)
      .where(and(or(eq(inboundEmail.state, "waiting"), and(eq(inboundEmail.state, "working"), isStale)), not(isPersonBusy)))
      .orderBy(asc(inboundEmail.sentAt))
      .limit(1);
    if (!next) return undefined;
    const [row] = await tx
      .update(inboundEmail)
      .set({ state: "working", startedAt: sql`now()`, tries: sql`${inboundEmail.tries} + 1` })
      .where(eq(inboundEmail.id, next.id))
      .returning();
    return row;
  });
}

export async function finishInbound(id: string, outcome: string | null): Promise<void> {
  await getDb().update(inboundEmail).set({ state: "done", outcome }).where(eq(inboundEmail.id, id));
}

/** Puts an email back in line, or stops after the last try. Returns whether it stopped. */
export async function failInbound({ id, tries }: InboundEmail): Promise<boolean> {
  const isLast = tries >= MAX_TRIES;
  await getDb().update(inboundEmail).set({ state: isLast ? "failed" : "waiting" }).where(eq(inboundEmail.id, id));
  return isLast;
}

export async function setInboundPerson(id: string, employeeId: string): Promise<void> {
  await getDb().update(inboundEmail).set({ employeeId }).where(eq(inboundEmail.id, id));
}

export async function retryInbound(tx: Transaction, id: string): Promise<void> {
  await tx.update(inboundEmail).set({ state: "waiting", tries: 0 }).where(eq(inboundEmail.id, id));
}

export async function findInbound(id: string): Promise<InboundEmail | undefined> {
  const [row] = await getDb().select().from(inboundEmail).where(eq(inboundEmail.id, id));
  return row as InboundEmail | undefined;
}

/** The newest email of a person that was recognized as theirs. */
export async function findLatestInbound(employeeId: string): Promise<InboundEmail | undefined> {
  const [row] = await getDb()
    .select()
    .from(inboundEmail)
    .where(and(eq(inboundEmail.employeeId, employeeId), isNull(inboundEmail.outcome)))
    .orderBy(desc(inboundEmail.sentAt))
    .limit(1);
  return row as InboundEmail | undefined;
}

/** The person whose letter was sent to this exact address. */
export async function findCandidateByAddress(address: string): Promise<string | undefined> {
  const [row] = await getDb()
    .select({ id: employee.id })
    .from(employee)
    .innerJoin(letter, eq(letter.employeeId, employee.id))
    .where(and(eq(sql`lower(${employee.email})`, address.toLowerCase()), isNotNull(letter.sentAt)))
    .limit(1);
  return row?.id;
}

/** The person whom one of our emails in this conversation went to. */
export async function findCandidateByThread(threadId: string): Promise<string | undefined> {
  const [row] = await getDb()
    .select({ id: outboundEmail.employeeId })
    .from(outboundEmail)
    .where(and(eq(outboundEmail.gmailThreadId, threadId), sql`${outboundEmail.purpose} <> 'alert'`))
    .limit(1);
  return row?.id;
}

/** Addresses that a reply can come from. */
export async function listCandidateAddresses(): Promise<string[]> {
  const rows = await getDb()
    .selectDistinct({ email: employee.email })
    .from(employee)
    .innerJoin(letter, eq(letter.employeeId, employee.id))
    .where(and(isNotNull(letter.sentAt), isNotNull(employee.email)));
  return rows.flatMap(({ email }) => (email ? [email] : []));
}

/** Emails of the last week that the agent did nothing with, newest first. */
export async function listLeftAlone() {
  return getDb()
    .select({ id: inboundEmail.id, sender: inboundEmail.sender, outcome: inboundEmail.outcome, sentAt: inboundEmail.sentAt })
    .from(inboundEmail)
    .where(and(isNotNull(inboundEmail.outcome), isNull(inboundEmail.employeeId), sql`${inboundEmail.receivedAt} > now() - interval '7 days'`))
    .orderBy(desc(inboundEmail.sentAt))
    .limit(5);
}

/** The latest 10, newest first, for the page that checks the connections. */
export async function listInbound() {
  return getDb().select().from(inboundEmail).orderBy(desc(inboundEmail.receivedAt)).limit(10);
}
