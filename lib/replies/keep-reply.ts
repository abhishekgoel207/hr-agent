import "server-only";
import type { EmployeeRecord, Transaction } from "../db/employee-record";
import type { SavedLetter } from "../db/letters";
import { addOutbound } from "../db/outbound-emails";
import type { ReplyTarget } from "./reply-target";

type Reply = {
  person: EmployeeRecord;
  letter: SavedLetter;
  replyTo: ReplyTarget;
  /** The same for the same answer, so that a repeated try can't send it twice. */
  key: string;
  purpose: "automatic_reply" | "approved_reply";
  body: string;
  reason: string;
  policies?: object[];
};

/** Keeps an answer to a candidate. It can only go to their address on record, in the same conversation. */
export async function keepReply(tx: Transaction, { person, letter, replyTo, key, purpose, body, reason, policies = [] }: Reply): Promise<string> {
  if (!person.email) throw new Error("This person has no address.");
  return addOutbound(
    {
      ...{ employeeId: person.id, letterId: letter.id, key, purpose, body },
      ...{ recipient: person.email, subject: replySubject(letter) },
      ...{ gmailThreadId: replyTo.threadId, inReplyTo: replyTo.messageIdHeader },
      contextUsed: { reason, policies },
    },
    tx,
  );
}

/** Gmail keeps a conversation together only while the subject stays the same. */
export function replySubject({ candidateEmail }: SavedLetter): string {
  const subject = candidateEmail?.subject ?? "Your joining letter";
  return /^re:/i.test(subject) ? subject : `Re: ${subject}`;
}
