"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { sendDocument, type UploadOutcome } from "@/lib/knowledge/send-document";
import { MAX_FILE_BYTES, TOO_LARGE } from "@/lib/knowledge/upload-rules";
import { mainButton } from "./button-styles";
import { ColorLabel } from "./color-label";
import { FileInput } from "./file-input";

/** Reading a template takes a while, so a few are read at the same time. */
const AT_ONCE = 3;

type Progress = { name: string; step: string; outcome?: UploadOutcome };

/** Adds several letter templates at once, just as they are. */
export function TemplateUpload() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  function update(index: number, change: Partial<Progress>) {
    setProgress((all) => all.map((one, i) => (i === index ? { ...one, ...change } : one)));
  }

  async function upload(event: FormEvent) {
    event.preventDefault();
    setIsBusy(true);
    setProgress(files.map(({ name }) => ({ name, step: "Waiting for its turn…" })));
    const waiting = [...files.entries()];
    const work = async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        const [index, file] = next;
        update(index, { step: "Sending the file…" });
        update(index, { outcome: await send(file, (step) => update(index, { step })) });
        router.refresh();
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    setIsBusy(false);
    setFiles([]);
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <form onSubmit={upload} className="space-y-4">
      <fieldset disabled={isBusy} className="space-y-4">
        <FileInput
          ref={fileInput}
          label="Word files (.docx), up to 10 MB each"
          multiple
          onChange={setFiles}
        />
        <p className="text-sm text-gray-600">
          Add them as they are. The agent works out what each one is for, and you
          check the result below. If a file holds a real person&apos;s details,
          replace them with made-up ones first.
        </p>
        <button type="submit" className={mainButton}>
          {isBusy ? "Adding…" : "Add templates"}
        </button>
      </fieldset>
      <ul role="status" className="space-y-1 text-sm">
        {progress.map(({ name, step, outcome }, index) => (
          <li key={index} className="wrap-anywhere">
            {name}: {outcome ? <Result outcome={outcome} /> : step}
          </li>
        ))}
      </ul>
    </form>
  );
}

function send(file: File, onStep: (text: string) => void): Promise<UploadOutcome> | UploadOutcome {
  if (file.size > MAX_FILE_BYTES) return { type: "failed", reason: TOO_LARGE };
  return sendDocument(file, { kind: "template", fileName: file.name, fileSize: file.size }, onStep);
}

function Result({ outcome }: { outcome: UploadOutcome }) {
  return outcome.type === "failed" ? (
    <>
      <ColorLabel color="red">Failed</ColorLabel> {outcome.reason}
    </>
  ) : (
    <ColorLabel color="green">Added</ColorLabel>
  );
}
