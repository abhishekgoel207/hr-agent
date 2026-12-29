import type { GoogleService } from "./google-services";

/** Google answered, but didn't do what it was asked. */
export class GoogleError extends Error {
  readonly status: number;

  constructor(serviceName: string, status: number, data?: unknown) {
    const code = googleCode(data);
    super(
      `${serviceName} answered with status ${status}${code ? ` (${code})` : ""}.`,
    );
    this.status = status;
  }
}

/** Google's short code for a problem. Its longer message is left out, because it can repeat what was sent. */
function googleCode(data: unknown): string | undefined {
  const { error } = (data ?? {}) as {
    error?: { errors?: { reason?: string }[] };
  };
  return error?.errors?.[0]?.reason;
}

/** True for a clear no, which means nothing was done. Anything else leaves it open. */
export function isClearNo(error: unknown): boolean {
  const { status = 0 } = readCodes(error);
  // 408 means that a service in between stopped waiting for the answer.
  return status >= 400 && status < 500 && status !== 408;
}

/** True when a service turned us away for now. Waiting a few minutes fixes it. */
export function isTooManyRequests(error: unknown): boolean {
  return readCodes(error).status === 429;
}

/** What went wrong, in words that make sense on a page. */
export function plainReason(error: unknown, service: GoogleService): string {
  const { status, code } = readCodes(error);
  if (!isClearNo(error)) return "No clear answer came back.";
  if (isTooManyRequests(error)) {
    return "There were too many requests. Wait a few minutes, then try again.";
  }
  return error instanceof GoogleError
    ? googleReason(error.status, service)
    : composioReason(service, status, code);
}

function googleReason(status: number, service: GoogleService): string {
  if (status === 401 || status === 403) {
    return `${service.name} refused access. Connect it again with ${service.connectCommand}.`;
  }
  return service.notAccepted;
}

function composioReason(
  service: GoogleService,
  status?: number,
  code?: string,
): string {
  if (status === 401) {
    return "Composio didn't accept the app's key. Check COMPOSIO_API_KEY.";
  }
  if (status === 404 || code === "ExternalProxy_UserIdMismatch") {
    return `Composio has no such ${service.name} connection for this app. Check ${service.accountSetting} and COMPOSIO_USER_ID.`;
  }
  return `Composio refused the request. Check the connection with ${service.connectCommand}.`;
}

/**
 * A technical note, for the terminal only. It leaves out Composio's own message,
 * because that repeats part of a key it doesn't accept.
 */
export function technicalNote(error: unknown): string {
  const { status, code = "" } = readCodes(error);
  if (!status || error instanceof GoogleError) return String(error);
  return `Composio answered with status ${status} ${code}`.trim();
}

/** Composio keeps its own code for a problem deep inside the error. */
type ErrorWithCodes = {
  status?: number;
  code?: string;
  error?: { slug?: string; error?: { slug?: string } };
} | null;

function readCodes(error: unknown): { status?: number; code?: string } {
  const details = error as ErrorWithCodes;
  return {
    status: details?.status,
    code:
      details?.error?.error?.slug ?? details?.error?.slug ?? details?.code,
  };
}
