/** Gmail answered, but didn't do what it was asked. */
export class GmailError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Gmail answered with status ${status}.`);
    this.status = status;
  }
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
export function plainReason(error: unknown): string {
  const { status, code } = readCodes(error);
  if (!isClearNo(error)) return "No clear answer came back.";
  if (isTooManyRequests(error)) {
    return "There were too many requests. Wait a few minutes, then try again.";
  }
  return error instanceof GmailError
    ? gmailReason(error.status)
    : composioReason(status, code);
}

function gmailReason(status: number): string {
  if (status === 401 || status === 403) {
    return "Gmail refused access to the mailbox. Connect it again with npm run composio:connect.";
  }
  return "Gmail didn't accept the email. Check the address it was going to.";
}

function composioReason(status?: number, code?: string): string {
  if (status === 401) {
    return "Composio didn't accept the app's key. Check COMPOSIO_API_KEY.";
  }
  if (status === 404 || code === "ExternalProxy_UserIdMismatch") {
    return "Composio has no such mailbox for this app. Check COMPOSIO_GMAIL_ACCOUNT_ID and COMPOSIO_USER_ID.";
  }
  return "Composio refused the request. Check the mailbox with npm run composio:connect.";
}

/**
 * A technical note, for the terminal only. It leaves out Composio's own message,
 * because that repeats part of a key it doesn't accept.
 */
export function technicalNote(error: unknown): string {
  const { status, code = "" } = readCodes(error);
  if (!status || error instanceof GmailError) return String(error);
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
