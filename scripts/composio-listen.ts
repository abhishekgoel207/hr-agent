import "./load-env";
import { createInterface } from "node:readline/promises";
import { plainReason, technicalNote } from "../lib/composio/errors";
import { getGmailTrigger, type GmailTrigger } from "../lib/composio/gmail-trigger";
import { getSetting, missingSettings } from "../lib/composio/settings";
import {
  findWebhookAddress,
  registerWebhook,
} from "../lib/composio/webhook-address";
import { saveSettings } from "./save-settings";
import { stop } from "./stop";

/** Has Composio tell the live app about new email in the HR mailbox. */
async function main() {
  const missing = missingSettings([
    "APP_URL",
    "COMPOSIO_API_KEY",
    "COMPOSIO_USER_ID",
    "COMPOSIO_GMAIL_ACCOUNT_ID",
  ]);
  if (missing.length > 0) {
    return stop(`Add ${missing.join(", ")} to .env.local, then run this again.`);
  }

  const address = webhookAddress();
  if (!address) {
    return stop("APP_URL must be the app's Render address, starting with https://");
  }

  const current = await findWebhookAddress();
  if (current && current !== address && !(await mayReplace(current, address))) {
    return stop("Nothing was changed.");
  }

  const secret = await registerWebhook(address);
  const trigger = await getGmailTrigger();
  saveSettings({
    COMPOSIO_WEBHOOK_SECRET: secret,
    COMPOSIO_TRIGGER_ID: trigger.id,
  });

  console.log(`Composio now sends events to:
  ${address}

${describeTrigger(trigger)}

Saved COMPOSIO_WEBHOOK_SECRET and COMPOSIO_TRIGGER_ID in .env.local.
Copy both to Render. Until then, the app refuses every event.`);
}

/** Null when APP_URL isn't a full, secure address. */
function webhookAddress(): string | null {
  const appUrl = getSetting("APP_URL");
  if (!URL.canParse(appUrl) || !appUrl.startsWith("https://")) return null;
  return new URL("/api/webhooks/composio", appUrl).toString();
}

/** Asks first, because everything in the Composio project shares one webhook. */
async function mayReplace(current: string, address: string): Promise<boolean> {
  console.log(`This Composio project already sends its events to:
  ${current}
It can only have one address. If you replace it, that one stops getting events, and this one gets them:
  ${address}`);

  const terminal = createInterface(process.stdin, process.stdout);
  const answer = await terminal.question(
    'Type "yes" to replace it, or press Enter to stop: ',
  );
  terminal.close();
  return answer.trim().toLowerCase() === "yes";
}

function describeTrigger({ isNew, minutesBetweenChecks }: GmailTrigger): string {
  const start = isNew
    ? "Made a Gmail trigger."
    : "The Gmail trigger was already there, so no second one was made.";
  if (minutesBetweenChecks === null) {
    return `${start} New email is reported in real time, so there is no checking interval.`;
  }
  return `${start} Composio checks for new email every ${minutesBetweenChecks} min, the shortest interval it allows.`;
}

main().catch((error) =>
  stop(`${plainReason(error)} (${technicalNote(error)})`),
);
