import "server-only";
import { desc } from "drizzle-orm";
import { getDb } from ".";
import { connectionCheck } from "./schema";

type NewRow = Omit<typeof connectionCheck.$inferInsert, "receivedAt">;

/** One row of the received list on /checks. */
export type ReceivedEmail = Awaited<
  ReturnType<typeof listReceivedEmails>
>[number];

/** Saves an email we were told about. Saving the same one again changes nothing. */
export async function saveReceivedEmail(email: NewRow): Promise<void> {
  try {
    await getDb().insert(connectionCheck).values(email).onConflictDoNothing();
  } catch (error) {
    // The original error repeats the sender and subject, so only its code is passed on.
    throw new Error(`The database didn't save it (${databaseCode(error)}).`);
  }
}

/** The latest 10, newest first. */
export async function listReceivedEmails() {
  return getDb()
    .select({
      id: connectionCheck.gmailMessageId,
      sender: connectionCheck.sender,
      subject: connectionCheck.subject,
      sentAt: connectionCheck.sentAt,
      receivedAt: connectionCheck.receivedAt,
    })
    .from(connectionCheck)
    .orderBy(desc(connectionCheck.receivedAt))
    .limit(10);
}

/** The short code for a database problem, such as 42P01 for a missing table. */
function databaseCode(error: unknown): string {
  const { cause } = error as { cause?: { code?: string } };
  return cause?.code ?? "no code";
}
