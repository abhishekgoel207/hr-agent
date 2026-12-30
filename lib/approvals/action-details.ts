import type { ChangeRequest } from "../changes/change-request";
import type { ReplyTarget } from "../replies/reply-target";

/** What each kind of item under "Waiting for you" keeps with it. */

export type LetterRequest = {
  summary: string;
  unusual: string | null;
};

export type ApplyingPolicy = { policy: string; section: string | null; text: string };

export type ChangeDetails = {
  requests: ChangeRequest[];
  /** How many times this person has asked for changes. */
  round: number;
  /** The email that an answer replies to. */
  replyTo: ReplyTarget;
  /** Why there is no letter to approve, or null when there is one. */
  notPrepared: string | null;
  /** Policies that say something about it. */
  policies: ApplyingPolicy[];
};

export type ProblemDetails = { outboundId?: string; inboundId?: string };

export type LateYesDetails = { replyTo: ReplyTarget; words: string };

export type QuestionDetails = {
  replyTo: ReplyTarget;
  words: string;
  why: string;
  /** The finished email. The manager sees it before it goes out. */
  draft?: { id: string; body: string };
};
