import "server-only";
import { findOutbound, setOutboundState } from "../db/outbound-emails";
import { retryInbound } from "../db/inbound-emails";
import { settle } from "../outbound/deliver";
import { sendAndReport } from "../outbound/send-and-report";
import type { ProblemDetails } from "./action-details";
import { finishPress } from "./press";
import { SETTLED, withClaim, type Outcome } from "./with-claim";

const TYPES = ["fix_problem" as const];
const SENDING_LASTS_MS = 3 * 60_000;

/** Sends an email that didn't go out. If that isn't certain, the Sent folder is checked first. */
export function sendAgain(actionId: string): Promise<Outcome> {
  return withClaim(actionId, TYPES, async ({ actionDetails }) => {
    const { outboundId } = actionDetails as ProblemDetails;
    const email = outboundId ? await findOutbound(outboundId) : undefined;
    if (!email) return { ok: false, reason: SETTLED };
    if (email.state === "sent") return { ok: true, note: "It was already sent." };
    if (email.state === "sending" && email.startedAt && Date.now() - email.startedAt.getTime() < SENDING_LASTS_MS) {
      return { ok: false, reason: "This email is being sent right now." };
    }
    if (email.state === "unclear" || email.state === "sending") {
      const found = await settle(email);
      if (found.state === "sent") return { ok: true, note: "It had already gone out, so it wasn't sent again." };
      // If the Sent folder can't be read, sending could make a second copy.
      if (found.state === "unclear" && !found.isMissing) return { ok: false, reason: found.reason };
      await setOutboundState(email.id, "ready");
    }
    const result = await sendAndReport(email.id);
    return result.state === "sent" ? { ok: true, note: "Sent." } : { ok: false, reason: result.reason };
  });
}

/** Has the agent read an email again that it couldn't handle. */
export function readReplyAgain(actionId: string): Promise<Outcome> {
  return withClaim(actionId, TYPES, async (action) => {
    const { inboundId } = action.actionDetails as ProblemDetails;
    if (!inboundId) return { ok: false, reason: SETTLED };
    return finishPress(action, { result: "done", note: "The agent is reading it again.", save: (tx) => retryInbound(tx, inboundId) });
  });
}

/** For a problem that the manager sorted out themselves. An unsent email can't be closed this way. */
export function closeProblem(actionId: string): Promise<Outcome> {
  return withClaim(actionId, TYPES, async (action) =>
    (action.actionDetails as ProblemDetails).outboundId
      ? { ok: false, reason: "This email still has to go out." }
      : finishPress(action, { result: "done", note: "Closed." }),
  );
}
