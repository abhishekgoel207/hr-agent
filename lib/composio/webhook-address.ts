import { createComposio } from "./client";

/** The address that Composio sends events to now, if any. A project can only have one. */
export async function findWebhookAddress(): Promise<string | undefined> {
  const { items } = await createComposio().webhooks.subscriptions.list();
  return items[0]?.webhookUrl;
}

/**
 * Makes this the address that Composio sends every event to, in place of any
 * other. Returns the secret that Composio signs its requests with.
 */
export async function registerWebhook(address: string): Promise<string> {
  const { secret } = await createComposio().webhooks.subscriptions.set({
    webhookUrl: address,
    enabledEvents: ["composio.trigger.message"],
    version: "V3",
  });
  if (!secret) throw new Error("Composio didn't give a webhook secret.");
  return secret;
}
