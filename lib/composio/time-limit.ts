const TIME_LIMIT_MS = 30_000;

/** Stops a call after 30 seconds, and stops waiting even if a reply stalls halfway. */
export function withTimeLimit<Reply>(
  call: (signal: AbortSignal) => Promise<Reply>,
): Promise<Reply> {
  const signal = AbortSignal.timeout(TIME_LIMIT_MS);
  const timeIsUp = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  });
  return Promise.race([call(signal), timeIsUp]);
}
