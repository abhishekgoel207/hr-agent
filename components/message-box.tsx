"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { MAX_MESSAGE_LENGTH } from "@/lib/agent/limits";

const SAMPLE =
  "Onboard Priya Nair as a Senior Analyst in Pune, India. Full-time, 24 lakh a year, starting March 1, 2027.";

type MessageBoxProps = {
  isBusy: boolean;
  /** True while an earlier message still needs "Try again". */
  isBlocked: boolean;
  showSample: boolean;
  onSend: (text: string) => void;
};

export function MessageBox({ isBusy, isBlocked, showSample, onSend }: MessageBoxProps) {
  const [text, setText] = useState("");
  const canSend = !isBusy && !isBlocked && text.trim() !== "";

  function send(event?: FormEvent) {
    event?.preventDefault();
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  }

  /** Enter sends. Shift and Enter starts a new line. */
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <form onSubmit={send} className="mt-6 text-sm">
      {showSample && (
        <button
          type="button"
          onClick={() => setText(SAMPLE)}
          className="mb-4 block w-full rounded-lg border border-dashed border-gray-300 p-4 text-left text-gray-600 hover:bg-gray-50"
        >
          <span className="block font-medium text-gray-900">
            Try this example
          </span>
          {SAMPLE}
        </button>
      )}
      <label>
        <span className="font-medium">Message</span>
        <textarea
          rows={3}
          maxLength={MAX_MESSAGE_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
        />
      </label>
      <div className="mt-3 flex items-start gap-4">
        <button
          type="submit"
          disabled={!canSend}
          className="rounded-lg bg-gray-900 px-4 py-2 font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:bg-gray-500"
        >
          {isBusy ? "Working…" : "Send"}
        </button>
        <p className="py-2 text-gray-600">
          Refreshing clears this chat. To pick up again, write “Continue with”
          and the person&apos;s name.
        </p>
      </div>
    </form>
  );
}
