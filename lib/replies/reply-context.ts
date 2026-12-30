import type { ChangeRequest } from "../changes/change-request";
import type { EmployeeRecord, Transaction } from "../db/employee-record";
import type { InboundEmail } from "../db/inbound-emails";
import type { SavedLetter } from "../db/letters";
import type { ReplyTarget } from "./reply-target";
import type { ReplyItem } from "./understand-reply";

/** Everything our code fixes before the agent looks at a reply. It is about one person only. */
export type ReplyContext = {
  inbound: InboundEmail;
  person: EmployeeRecord;
  /** The version that the person has. */
  letter: SavedLetter;
  text: string;
  items: ReplyItem[];
  replyTo: ReplyTarget;
  /** Whether it answers an email from before the latest version was sent. */
  answersOlderVersion: boolean;
  /** Whether our last email asked something, so that a bare "yes" may be about that. */
  answersQuestion: boolean;
};

/** One step of saving. It returns the IDs of emails that are sent once everything is saved. */
export type Save = (tx: Transaction) => Promise<string[] | void>;

/** What a reply leads to. Nothing happens until all of it is saved together. */
export type Reaction = {
  /** Paragraphs for one email to the candidate. */
  paragraphs: string[];
  /** What the manager must look at. */
  questions: { words: string; why: string }[];
  saves: Save[];
  /** News for the manager, by email. */
  alerts: string[];
  /** Why the email says what it says, for the record. */
  reasons: string[];
  policies: object[];
  asksForChange: boolean;
  /** Requests that wait for the candidate's answer to our question. */
  pendingRequests: ChangeRequest[];
};

export function emptyReaction(): Reaction {
  return { paragraphs: [], questions: [], saves: [], alerts: [], reasons: [], policies: [], asksForChange: false, pendingRequests: [] };
}

export function say(reaction: Reaction, paragraph: string, reason: string) {
  if (!reaction.paragraphs.includes(paragraph)) reaction.paragraphs.push(paragraph);
  reaction.reasons.push(reason);
}
