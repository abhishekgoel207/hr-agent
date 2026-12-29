import "server-only";
import type { VerifyWebhookResult } from "@composio/core";
import { createComposio } from "./client";
import { getSetting } from "./settings";

// Far more than the text of an email needs.
const SIZE_LIMIT_BYTES = 5 * 1024 * 1024;

/**
 * Checks Composio's signature against the untouched request. Returns null when
 * the signature is missing, wrong or old, when the request is too big, and for
 * every request while the secret isn't set.
 */
export async function readTrustedEvent(
  request: Request,
): Promise<VerifyWebhookResult | null> {
  try {
    return await createComposio().triggers.parse(request, {
      verifySecret: getSetting("COMPOSIO_WEBHOOK_SECRET"),
      maxBodyBytes: SIZE_LIMIT_BYTES,
    });
  } catch (error) {
    process.stderr.write(`Refused a webhook request. ${String(error)}\n`);
    return null;
  }
}
