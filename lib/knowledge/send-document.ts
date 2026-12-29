import type { UploadDetails } from "./upload-details";
import { DETAILS_HEADER, type UploadEvent } from "./upload-rules";

/** Any step but the last can be shown while the server works. */
export type UploadOutcome = Exclude<UploadEvent, { type: "step" }>;

const noAnswer: UploadOutcome = {
  type: "failed",
  reason:
    "The app stopped answering. The document may still have been added, so reload the page and check the list before trying again.",
};

/** Sends a file from the browser, and passes on each step until the last one. */
export async function sendDocument(
  file: File,
  details: UploadDetails,
  onStep: (text: string) => void,
): Promise<UploadOutcome> {
  try {
    const response = await fetch("/api/knowledge/documents", {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        // Encoded, because a header can't hold every letter.
        [DETAILS_HEADER]: encodeURIComponent(JSON.stringify(details)),
      },
      body: file,
    });
    for await (const event of readEvents(response)) {
      if (event.type !== "step") return event;
      onStep(event.text);
    }
  } catch {
    // Covers losing the connection and an answer that didn't come from the app.
  }
  return noAnswer;
}

async function* readEvents(response: Response): AsyncGenerator<UploadEvent> {
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  if (!reader) return;

  let waiting = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (waiting + value).split("\n");
    waiting = lines.pop() ?? "";
    for (const line of lines) yield JSON.parse(line) as UploadEvent;
  }
}
