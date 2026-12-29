"use client";

import { startTransition, useActionState } from "react";
import { sendTestEmail, type TestEmailResult } from "@/app/checks/actions";

/** Sends the test email once per click, then shows how it went. */
export function TestEmailButton() {
  const [result, send, isSending] = useActionState(tryToSend, null);

  return (
    <>
      <button
        type="button"
        disabled={isSending}
        onClick={() => startTransition(send)}
        className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:bg-gray-500"
      >
        {isSending ? "Sending…" : "Send test email"}
      </button>
      <div role="status">
        {result && !isSending && <Result result={result} />}
      </div>
    </>
  );
}

/** Also covers losing touch with the app itself, for example while it restarts. */
async function tryToSend(): Promise<TestEmailResult | null> {
  try {
    return await sendTestEmail();
  } catch {
    return {
      sent: false,
      reason:
        "The app didn't answer. The email may still have been sent, so check the HR mailbox's Sent folder before trying again.",
      time: new Date().toISOString(),
    };
  }
}

function Result({ result }: { result: TestEmailResult }) {
  const color = result.sent
    ? "bg-green-100 text-green-800"
    : "bg-red-100 text-red-800";

  return (
    <div className="mt-4">
      <p>
        <span
          className={`mr-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}
        >
          {result.sent ? "Sent" : "Failed"}
        </span>{" "}
        <time dateTime={result.time} className="text-gray-600">
          {new Date(result.time).toLocaleString()}
        </time>
      </p>
      <p className="mt-2 break-words">
        {result.sent ? `Message ID: ${result.messageId}` : result.reason}
      </p>
    </div>
  );
}
