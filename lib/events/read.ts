/** Reads the events that sendEvents sends, in the browser, as they arrive. */
export async function* readEvents<Event>(response: Response): AsyncGenerator<Event> {
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  if (!reader) return;

  let waiting = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (waiting + value).split("\n");
    waiting = lines.pop() ?? "";
    for (const line of lines) {
      // The server sends an empty line now and then to keep the connection open.
      if (line) yield JSON.parse(line) as Event;
    }
  }
}
