import { APICallError } from "ai";

/** The parts of an OpenRouter error that are safe to use. Its message is left out. */
type ErrorDetails = {
  code?: number | string | null;
  metadata?: { error_type?: string; limit_source?: string } | null;
};

/** What went wrong, in words that make sense on a page. */
export function plainReason(error: unknown, model: string): string {
  if (isTimeUp(error)) return "No answer came back in time. Try again.";
  if (!APICallError.isInstance(error)) return "No clear answer came back.";

  const { status, limitSource } = readDetails(error);
  switch (status) {
    case 400:
      return `OpenRouter didn't accept the request. Check that ${model} is the right model name.`;
    case 401:
      return "OpenRouter didn't accept the app's key. Check OPENROUTER_API_KEY.";
    case 402:
      return "The OpenRouter account or key is out of credit.";
    case 403:
      return limitSource
        ? "The spending limit on OpenRouter is used up."
        : "OpenRouter blocked the request. Check the key's rules and the privacy settings there.";
    case 404:
      return `OpenRouter has no provider for ${model} that keeps no data, or no model with that name. The app never uses a provider that keeps data.`;
    case 429:
      return "The model is too busy, or there were too many requests. Wait a minute, then try again.";
    case 503:
      return `No provider that keeps no data is free to run ${model} right now. Try again later.`;
    default:
      return "The model's provider had a problem. Try again.";
  }
}

/** A technical note, for the terminal only. The full error repeats the prompt, so it is never logged. */
export function technicalNote(error: unknown): string {
  if (!APICallError.isInstance(error)) {
    return error instanceof Error ? error.name : "Unknown problem";
  }
  const { status, type } = readDetails(error);
  return `OpenRouter answered with status ${status ?? "unknown"} ${type ?? ""}`.trim();
}

function isTimeUp(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

function readDetails(error: APICallError) {
  const data = error.data as (ErrorDetails & { error?: ErrorDetails }) | undefined;
  const details = data?.error ?? data;
  // A problem halfway through arrives with status 200 and the real code inside.
  const status =
    error.statusCode === 200 ? Number(details?.code) : error.statusCode;
  return {
    status,
    type: details?.metadata?.error_type,
    limitSource: details?.metadata?.limit_source,
  };
}
