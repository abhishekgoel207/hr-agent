import "server-only";
import { claimInbound, failInbound, findInbound, finishInbound, type InboundEmail } from "../db/inbound-emails";
import { databaseCode } from "../postgres/errors";
import { technicalNote } from "../composio/errors";
import { handleReply } from "./handle-reply";
import { reportProblem } from "./report-problem";

const WAIT_AFTER_FAILURE_MS = 15_000;

// Kept on globalThis so that a reload while you develop keeps it.
const shared = globalThis as typeof globalThis & { handlingReplies?: Promise<void> };

/** Handles every waiting email, one after the other. A second call waits for the first, then looks again. */
export async function handleWaitingReplies(): Promise<void> {
  while (shared.handlingReplies) await shared.handlingReplies;
  shared.handlingReplies = handleAll().finally(() => (shared.handlingReplies = undefined));
  await shared.handlingReplies;
}

async function handleAll() {
  try {
    for (let next = await claimInbound(); next; next = await claimInbound()) await handleOne(next);
  } catch (error) {
    process.stderr.write(`Couldn't go through the replies (${databaseCode(error)}).\n`);
  }
}

async function handleOne(inbound: InboundEmail) {
  try {
    await finishInbound(inbound.id, await handleReply(inbound));
  } catch (error) {
    // Never holds the sender or any words of the email.
    process.stderr.write(`Couldn't handle a reply, try ${inbound.tries}. ${technicalNote(error)} (${databaseCode(error)})\n`);
    if (await failInbound(inbound)) return reportFailure(inbound.id);
    await new Promise((resolve) => setTimeout(resolve, WAIT_AFTER_FAILURE_MS));
  }
}

async function reportFailure(id: string) {
  const employeeId = (await findInbound(id))?.employeeId;
  if (!employeeId) return;
  await reportProblem(employeeId, id, "The agent couldn't handle a reply", "It tried 3 times. Read the email in the HR mailbox, or let the agent try again.");
}
