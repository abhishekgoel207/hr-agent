import type { UploadOutcome } from "@/lib/knowledge/send-document";
import { ColorLabel } from "./color-label";

type UploadResultProps = { outcome: Exclude<UploadOutcome, { type: "confirm" }> };

/** Says how an upload ended. */
export function UploadResult({ outcome }: UploadResultProps) {
  if (outcome.type === "failed") {
    return (
      <p>
        <ColorLabel color="red">Failed</ColorLabel> {outcome.reason}
      </p>
    );
  }
  return (
    <p>
      <ColorLabel color="green">Uploaded</ColorLabel>{" "}
      {outcome.type === "done" && `Version ${outcome.versionNo} is in use.`}
    </p>
  );
}
