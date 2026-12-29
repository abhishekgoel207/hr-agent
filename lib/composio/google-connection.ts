import {
  ConnectionRequestFailedError,
  ConnectionRequestTimeoutError,
  type ConnectionRequest,
} from "@composio/core";
import { createComposio } from "./client";
import type { GoogleService } from "./google-services";
import { getSetting } from "./settings";

const APPROVAL_LIMIT_MS = 5 * 60_000;

/** The IDs of the accounts that are connected to a service for this app. */
export async function listAccounts({
  toolkit,
}: GoogleService): Promise<string[]> {
  const { items } = await createComposio().connectedAccounts.list({
    userIds: [getSetting("COMPOSIO_USER_ID")],
    toolkitSlugs: [toolkit],
    statuses: ["ACTIVE"],
  });
  return items.filter(({ isDisabled }) => !isDisabled).map(({ id }) => id);
}

/** Starts a new connection. It works once someone approves it at its link. */
export async function startConnection(
  { toolkit }: GoogleService,
  setupId: string,
): Promise<ConnectionRequest> {
  const session = await createComposio().create(getSetting("COMPOSIO_USER_ID"), {
    toolkits: [toolkit],
    authConfigs: { [toolkit]: setupId },
    manageConnections: false,
    sandbox: { enable: false },
  });
  return session.authorize(toolkit);
}

/** Waits up to 5 minutes. False if nobody approved the link, or access was refused. */
export async function waitForApproval(
  request: ConnectionRequest,
): Promise<boolean> {
  try {
    await request.waitForConnection(APPROVAL_LIMIT_MS);
    return true;
  } catch (error) {
    if (error instanceof ConnectionRequestTimeoutError) return false;
    if (error instanceof ConnectionRequestFailedError) return false;
    throw error;
  }
}

/** Turns a connection off, so nothing can use it through Composio. */
export async function turnOffAccount(accountId: string): Promise<void> {
  await createComposio().connectedAccounts.disable(accountId);
}
