import { createComposio } from "./client";
import { isClearNo } from "./errors";
import { getSetting } from "./settings";

/** Composio's name for "a new email arrived". It watches the inbox only. */
export const NEW_EMAIL_TRIGGER = "GMAIL_NEW_GMAIL_MESSAGE";

export type GmailTrigger = {
  id: string;
  isNew: boolean;
  /** Null when Gmail tells Composio about new email straight away. */
  minutesBetweenChecks: number | null;
};

/** Finds the trigger for our connected mailbox, or makes one if there is none. */
export async function getGmailTrigger(): Promise<GmailTrigger> {
  const { triggers } = createComposio();
  const { items } = await triggers.listActive({
    connectedAccountIds: [getSetting("COMPOSIO_GMAIL_ACCOUNT_ID")],
    triggerNames: [NEW_EMAIL_TRIGGER],
    showDisabled: true,
  });
  const [existing] = items;
  if (!existing) return createShortestTrigger();

  if (existing.disabledAt) await triggers.enable(existing.id);
  return {
    id: existing.id,
    isNew: false,
    minutesBetweenChecks: existing.pollingInterval,
  };
}

/** Asks for a check every minute. If Composio refuses that, takes its default of 2 minutes. */
async function createShortestTrigger(): Promise<GmailTrigger> {
  try {
    return await createTrigger(1);
  } catch (error) {
    if (!isClearNo(error)) throw error;
    return createTrigger();
  }
}

/** Composio ignores the minutes if it can get new email from Gmail in real time. */
async function createTrigger(minutes?: number): Promise<GmailTrigger> {
  const trigger = await createComposio().triggers.create(
    getSetting("COMPOSIO_USER_ID"),
    NEW_EMAIL_TRIGGER,
    {
      connectedAccountId: getSetting("COMPOSIO_GMAIL_ACCOUNT_ID"),
      triggerConfig: {},
      pollingInterval: minutes,
    },
  );
  return {
    id: trigger.triggerId,
    isNew: true,
    minutesBetweenChecks: trigger.pollingInterval,
  };
}
