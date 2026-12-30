type Send<Event> = (event: Event) => void;

/** Something is sent at least this often, so that a long wait doesn't close the connection. */
const HEARTBEAT_MS = 15_000;

/**
 * Answers a request with one line of JSON for each event, as soon as it
 * happens. The work goes on even if the page is closed.
 */
export function sendEvents<Event>(
  work: (send: Send<Event>) => Promise<void>,
  onError: (error: unknown) => Event,
): Response {
  let isOpen = true;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (event: Event) => {
        if (isOpen) controller.enqueue(encoder.encode(toLine(event)));
      };
      const heartbeat = setInterval(() => {
        if (isOpen) controller.enqueue(encoder.encode("\n"));
      }, HEARTBEAT_MS);
      // Not awaited: the stream only starts to flow once this function returns.
      void work(send)
        .catch((error) => send(onError(error)))
        .finally(() => {
          clearInterval(heartbeat);
          if (isOpen) controller.close();
        });
    },
    cancel() {
      isOpen = false;
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store, no-transform",
    },
  });
}

/** Answers with a single event, such as a refusal. */
export function sendEvent(status: number, event: unknown): Response {
  return new Response(toLine(event), { status });
}

function toLine(event: unknown): string {
  return `${JSON.stringify(event)}\n`;
}
