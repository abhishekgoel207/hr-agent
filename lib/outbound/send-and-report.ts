import "server-only";
import { openSendProblem } from "../db/actions";
import { findOutbound, listStuckOutbound } from "../db/outbound-emails";
import { deliver, type Delivery } from "./deliver";

/** Sends a kept email. If it didn't go out, the manager sees it under "Waiting for you". */
export async function sendAndReport(id: string): Promise<Delivery> {
  const result = await deliver(id);
  if (result.state === "failed" || result.state === "unclear") await report(id, result.reason);
  return result;
}

/** Shows emails that a restart of the app interrupted. They are never sent again without the manager. */
export async function reportStuck(): Promise<void> {
  const stuck = await listStuckOutbound();
  await Promise.all(stuck.map(({ id }) => report(id, "The app stopped while it was sending this email.")));
}

async function report(id: string, reason: string) {
  const email = await findOutbound(id);
  // An alert that didn't go out isn't worth another item: the page shows the same news.
  if (!email || email.purpose === "alert" || email.state === "sent") return;
  const what = email.purpose === "letter" ? "The joining letter was not sent" : "A reply to the candidate was not sent";
  await openSendProblem(email, what, reason);
}
