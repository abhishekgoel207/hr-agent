/** The email that an answer belongs to. */
export type ReplyTarget = {
  /** Our own row for it. */
  inboundId: string;
  threadId: string;
  /** The ID that mail programs use, so that the answer lands below it. */
  messageIdHeader: string | null;
};
