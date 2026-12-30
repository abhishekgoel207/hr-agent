import { createComposio } from "./client";
import { GoogleError } from "./errors";
import type { GoogleService } from "./google-services";
import { getSetting } from "./settings";

export type GoogleRequest = {
  method: "GET" | "POST" | "PATCH";
  url: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: object;
};

type GoogleReply = {
  data: unknown;
  headers: Record<string, string>;
  /** Where a downloaded file can be fetched, for a short time. */
  fileUrl?: string;
};

/**
 * Calls Google through Composio, as one exact account. Composio passes a call on
 * once and never repeats it, so nothing can be sent or created twice.
 */
export async function callGoogle(
  service: GoogleService,
  accountId: string,
  { method, url, query, headers, body }: GoogleRequest,
  signal: AbortSignal,
): Promise<GoogleReply> {
  const reply = await createComposio().tools.proxyExecute(
    {
      userId: getSetting("COMPOSIO_USER_ID"),
      connectedAccountId: accountId,
      endpoint: url,
      method,
      body,
      parameters: [...asList("query", query), ...asList("header", headers)],
    },
    { signal },
  );
  if (reply.status !== 200) {
    throw new GoogleError(service.name, reply.status, reply.data);
  }
  return {
    data: reply.data,
    headers: reply.headers ?? {},
    fileUrl: reply.binary_data?.url,
  };
}

function asList(kind: "query" | "header", values: Record<string, string> = {}) {
  return Object.entries(values).map(([name, value]) => ({
    in: kind,
    name,
    value,
  }));
}
