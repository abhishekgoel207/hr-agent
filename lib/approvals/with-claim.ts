import "server-only";
import { claimAction, isActionOpen, releaseAction, type Action, type ActionType } from "../db/actions";

/** How a button press ended. The note is shown when it worked. */
export type Outcome = { ok: true; note: string } | { ok: false; reason: string };

export const SETTLED = "This was already settled, or something newer took its place. Reload the page.";

/** Runs one press of a button at a time for an item, and only while the item is open. */
export async function withClaim(
  id: string,
  types: ActionType[],
  work: (action: Action) => Promise<Outcome>,
): Promise<Outcome> {
  const action = await claimAction(id);
  if (!action) {
    return { ok: false, reason: (await isActionOpen(id)) ? "This is being handled right now. Wait a moment, then reload the page." : SETTLED };
  }
  try {
    return types.includes(action.actionType) ? await work(action) : { ok: false, reason: SETTLED };
  } finally {
    await releaseAction(id);
  }
}
