/** Stops the agent when its time is up. Drafting a letter gets more time. */
export type TimeBudget = { signal: AbortSignal; extendTo: (limitMs: number) => void; end: () => void };

export function startTimeBudget(limitMs: number): TimeBudget {
  const controller = new AbortController();
  const startedAt = Date.now();
  const stop = () => controller.abort(new DOMException("The time is up.", "TimeoutError"));
  let timer = setTimeout(stop, limitMs);
  return {
    signal: controller.signal,
    extendTo(newLimitMs) {
      clearTimeout(timer);
      timer = setTimeout(stop, Math.max(0, startedAt + newLimitMs - Date.now()));
    },
    end: () => clearTimeout(timer),
  };
}
