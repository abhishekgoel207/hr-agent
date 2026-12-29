"use client";

import { startTransition, useActionState, type ReactNode } from "react";

/** How a check went, ready to show. */
export type CheckResult = {
  passed: boolean;
  /** One word, such as "Sent". */
  label: string;
  /** A moment such as "2026-12-29T07:42:10.000Z". */
  time: string;
  details: ReactNode;
};

type CheckButtonProps = {
  label: string;
  /** Shown on the button while the check runs. */
  busyLabel: string;
  run: () => Promise<CheckResult>;
};

/** Runs a check once per click, then shows how it went. */
export function CheckButton({ label, busyLabel, run }: CheckButtonProps) {
  const [result, start, isBusy] = useActionState<CheckResult | null>(run, null);

  return (
    <>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => startTransition(start)}
        className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:bg-gray-500"
      >
        {isBusy ? busyLabel : label}
      </button>
      <div role="status">{result && !isBusy && <Result result={result} />}</div>
    </>
  );
}

function Result({ result }: { result: CheckResult }) {
  const color = result.passed
    ? "bg-green-100 text-green-800"
    : "bg-red-100 text-red-800";

  return (
    <div className="mt-4">
      <p>
        <span
          className={`mr-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}
        >
          {result.label}
        </span>{" "}
        <time dateTime={result.time} className="text-gray-600">
          {new Date(result.time).toLocaleString()}
        </time>
      </p>
      <div className="mt-2 break-words">{result.details}</div>
    </div>
  );
}
