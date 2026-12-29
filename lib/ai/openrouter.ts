import "server-only";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { getAiSetting } from "./settings";

/** Only providers that keep nothing. OpenRouter refuses the request when a model has none. */
const zeroRetention = { zdr: true, data_collection: "deny" };

/** Opens OpenRouter with the app's key. Every AI request goes through here. */
export function openOpenRouter() {
  return createOpenRouter({
    apiKey: getAiSetting("OPENROUTER_API_KEY"),
    fetch: sendWithZeroRetention,
  });
}

/**
 * Adds the zero data retention rule as a request leaves. A setting on a single
 * call replaces the package's shared settings, so the rule is added last, here.
 * A request it can't add the rule to is never sent.
 */
const sendWithZeroRetention: typeof fetch = async (address, options) => {
  if (typeof options?.body !== "string") {
    throw new Error("This request can't carry the zero data retention rule.");
  }
  const body = JSON.parse(options.body);
  body.provider = { ...body.provider, ...zeroRetention };
  return fetch(address, { ...options, body: JSON.stringify(body) });
};
