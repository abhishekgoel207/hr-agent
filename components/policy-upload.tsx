"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { sendDocument, type UploadOutcome } from "@/lib/knowledge/send-document";
import type { UploadDetails } from "@/lib/knowledge/upload-details";
import { MAX_FILE_BYTES, titleFrom, TOO_LARGE } from "@/lib/knowledge/upload-rules";
import { mainButton, plainButton } from "./button-styles";
import { FileInput } from "./file-input";
import { emptyFields, PolicyFields, type Fields } from "./policy-fields";
import { UploadResult } from "./upload-result";

/** Uploads one policy, and asks first when it is already here. */
export function PolicyUpload() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fields, setFields] = useState(emptyFields);
  const [step, setStep] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<UploadOutcome | null>(null);
  const isBusy = step !== null;

  function changeFile(chosen: File | null) {
    setFile(chosen);
    setOutcome(null);
    if (chosen) setFields({ ...fields, title: titleFrom(chosen.name) });
  }

  function changeFields(changed: Fields) {
    setFields(changed);
    // An earlier question may no longer fit what the form says now.
    setOutcome(null);
  }

  async function upload(confirmedVersion: number) {
    if (!file || isBusy) return;
    setOutcome(null);
    setStep("Sending the file…");
    const result = await checkThenSend(file, fields, confirmedVersion, setStep);
    setStep(null);
    setOutcome(result);
    if (result.type === "confirm") return;

    router.refresh();
    if (result.type === "done") clear();
  }

  function clear() {
    setFile(null);
    setFields(emptyFields);
    if (fileInput.current) fileInput.current.value = "";
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void upload(0);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={isBusy} className="space-y-4">
        <FileInput
          ref={fileInput}
          label="Word file (.docx), up to 10 MB"
          onChange={([chosen]) => changeFile(chosen ?? null)}
        />
        <PolicyFields fields={fields} onChange={changeFields} />
        {outcome?.type !== "confirm" && (
          <button type="submit" className={mainButton}>
            {isBusy ? "Uploading…" : "Upload"}
          </button>
        )}
      </fieldset>
      <div role="status" className="text-sm">
        {step}
        {outcome?.type === "confirm" && (
          <ConfirmVersion
            title={fields.title}
            latestVersion={outcome.latestVersion}
            onConfirm={() => void upload(outcome.latestVersion)}
            onCancel={() => setOutcome(null)}
          />
        )}
        {outcome && outcome.type !== "confirm" && (
          <UploadResult outcome={outcome} />
        )}
      </div>
    </form>
  );
}

/** Stops a file that is too large before it is sent. */
async function checkThenSend(
  file: File,
  fields: Fields,
  confirmedVersion: number,
  onStep: (text: string) => void,
): Promise<UploadOutcome> {
  if (file.size > MAX_FILE_BYTES) return { type: "failed", reason: TOO_LARGE };
  const details = {
    ...fields,
    kind: "policy",
    fileName: file.name,
    fileSize: file.size,
    confirmedVersion,
  } as UploadDetails;
  return sendDocument(file, details, onStep);
}

type ConfirmVersionProps = {
  title: string;
  latestVersion: number;
  onConfirm: () => void;
  onCancel: () => void;
};

function ConfirmVersion({
  title,
  latestVersion,
  onConfirm,
  onCancel,
}: ConfirmVersionProps) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="wrap-anywhere">
        “{title.trim()}” is already here, as version {latestVersion}. Add this
        file as version {latestVersion + 1}?
      </p>
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={onConfirm} className={mainButton}>
          Add version {latestVersion + 1}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={plainButton}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
