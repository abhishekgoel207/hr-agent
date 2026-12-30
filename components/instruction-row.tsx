"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { removeStandingInstruction } from "@/app/instructions/actions";
import { mainButton, plainButton } from "./button-styles";
import { LocalTime } from "./local-time";

type InstructionRowProps = {
  id: string;
  wording: string;
  scope: string;
  savedAt: string;
  timesApplied: number;
};

/** One standing instruction. Removing it asks first. */
export function InstructionRow({ id, wording, scope, savedAt, timesApplied }: InstructionRowProps) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function remove() {
    setIsBusy(true);
    setProblem(null);
    try {
      const { reason } = await removeStandingInstruction(id);
      setProblem(reason);
      if (!reason) router.refresh();
    } catch {
      setProblem("The app didn't answer. Reload the page and try again.");
    }
    setIsBusy(false);
  }

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-4 last:pb-0">
      <div className="min-w-0 flex-1 basis-80">
        <p className="font-medium wrap-anywhere">{wording}</p>
        <p className="mt-1 text-gray-600">
          Applies to {scope} · Saved <LocalTime time={savedAt} /> · Used{" "}
          {timesApplied === 1 ? "once" : `${timesApplied} times`}
        </p>
        {problem && <p role="alert" className="mt-1 text-red-700">{problem}</p>}
      </div>
      {isAsking ? (
        <div className="flex items-center gap-3">
          <span>Remove it for good?</span>
          <button type="button" disabled={isBusy} onClick={() => void remove()} className={mainButton}>
            {isBusy ? "Removing…" : "Yes, remove"}
          </button>
          <button type="button" disabled={isBusy} onClick={() => setIsAsking(false)} className={plainButton}>
            Keep it
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setIsAsking(true)} className={plainButton}>
          Remove
        </button>
      )}
    </li>
  );
}
