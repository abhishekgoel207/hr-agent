"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { sendDocument, type UploadOutcome } from "@/lib/knowledge/send-document";
import type { UploadDetails } from "@/lib/knowledge/upload-details";
import { MAX_FILE_BYTES, TOO_LARGE } from "@/lib/knowledge/upload-rules";
import { emptyFields, UploadFields, type Fields } from "./upload-fields";
import { UploadResult } from "./upload-result";

const buttonStyle =
  "rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:bg-gray-500";

/** Uploads one Word file, and asks first when the document is already here. */
export function UploadForm() {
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
    <form onSubmit={submit} className="mt-4 space-y-4">
      <fieldset disabled={isBusy} className="space-y-4">
        <label className="block text-sm">
          <span className="font-medium">Word file (.docx), up to 10 MB</span>
          <input
            ref={fileInput}
            type="file"
            accept=".docx"
            required
            onChange={(event) => changeFile(event.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-solid file:border-gray-300 file:bg-white file:px-3 file:py-2 file:font-medium"
          />
        </label>
        <UploadFields fields={fields} onChange={changeFields} />
        {outcome?.type !== "confirm" && (
          <button type="submit" className={buttonStyle}>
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
    employmentType: fields.kind === "template" ? fields.employmentType : null,
    fileName: file.name,
    fileSize: file.size,
    confirmedVersion,
  } as UploadDetails;
  return sendDocument(file, details, onStep);
}

/** Turns "time_off-policy.docx" into "time off-policy". */
function titleFrom(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_\s]+/g, " ")
    .trim();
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
        <button type="button" onClick={onConfirm} className={buttonStyle}>
          Add version {latestVersion + 1}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-100"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
