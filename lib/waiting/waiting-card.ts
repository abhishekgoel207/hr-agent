import type { ApplyingPolicy } from "../approvals/action-details";
import type { ActionType } from "../db/actions";

/** One item under "Waiting for you", ready to show. Everything in it comes from the database. */
export type WaitingCard = {
  id: string;
  type: ActionType;
  employeeId: string;
  name: string;
  /** When it was asked, such as "2027-03-01T09:30:00.000Z". */
  askedAt: string;
  summary: string;
  letter: LetterDetails | null;
  /** Only for a first letter. */
  request: { summary: string; unusual: string | null } | null;
  change: ChangeCard | null;
  problem: { reason: string; canSendAgain: boolean; canReadAgain: boolean } | null;
  lateYes: { words: string; acceptBy: string | null } | null;
  question: { words: string; why: string; draft: { id: string; body: string } | null } | null;
  /** The email that told the manager about it didn't go out. */
  isAlertMissing: boolean;
};

export type LetterDetails = {
  versionNo: number;
  terms: [string, string][];
  template: string;
  policies: string[];
  extraTerms: string[];
  whatChanged: string | null;
  pleaseCheck: string[];
  pdfLink: string;
  email: { to: string; subject: string; body: string };
};

export type ChangeCard = {
  requests: { what: string; words: string; current: string | null; requested: string; reason: string | null; problem: string | null }[];
  round: number;
  /** Until the accept-by date of the letter they have. */
  daysLeft: number | null;
  notPrepared: string | null;
  policies: ApplyingPolicy[];
};

/** An email that the agent left alone. */
export type LeftAlone = { id: string; sender: string; outcome: string; sentAt: string };
