import "server-only";
import { listEvents } from "../db/actions";
import { findOutbound } from "../db/outbound-emails";
import type { ReplyEventDetails } from "../db/reply-events";
import { threadLink } from "../links";
import type { ActivityLine } from "./activity-line";

const MAX_EVENTS = 15;

const resultNames = {
  approved: "You approved it.",
  changes_requested: "You asked for changes.",
  declined: "You declined it.",
  more_time: "You didn't accept it yet.",
  withdraw: "Withdrawn.",
  done: "Done.",
  replaced: "Something newer took its place.",
};

/** The latest things that happened with one person, in plain words. */
export async function listActivity(employeeId: string): Promise<ActivityLine[]> {
  const events = await listEvents(employeeId, MAX_EVENTS);
  return Promise.all(
    events.map(async ({ id, occurredAt, kind, summary, decision, reason, contextUsed, actionNeeded, actionResult, actionComment }) => {
      const { threadId, outboundId } = (contextUsed ?? {}) as Partial<ReplyEventDetails> & { outboundId?: string };
      const email = outboundId ? await findOutbound(outboundId) : undefined;
      const thread = threadId ?? email?.gmailThreadId;
      return {
        ...{ id, time: occurredAt.toISOString() },
        summary: kind === "candidate_reply" ? `They replied: ${summary}` : summary,
        details: [
          ...(decision ? [decision] : []),
          ...(reason ? [reason] : []),
          ...(actionResult ? [resultNames[actionResult]] : actionNeeded ? ["Waiting for you."] : []),
          ...(actionComment ? [`Your comment: ${actionComment}`] : []),
        ],
        threadLink: thread ? threadLink(thread) : null,
      };
    }),
  );
}
