"use client";

import { useState } from "react";
import {
  dismissInstructionProposal,
  removeStandingInstruction,
  saveInstructionProposal,
  type InstructionResult,
} from "@/app/instructions/actions";
import type { InstructionCard as Card } from "@/lib/instructions/instruction";
import { mainButton, plainButton } from "./button-styles";

const NO_ANSWER = "The app didn't answer. Check the list on the Knowledge page before you try again.";

/** Asks the manager to save or remove a standing instruction. Only these buttons can do it. */
export function InstructionCard({ card }: { card: Card }) {
  const [isBusy, setIsBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(action: () => Promise<InstructionResult>, result: string) {
    setIsBusy(true);
    setProblem(null);
    try {
      const { reason } = await action();
      if (reason) setProblem(reason);
      else setDone(result);
    } catch {
      setProblem(NO_ANSWER);
    }
    setIsBusy(false);
  }

  const isSave = card.type === "save";
  return (
    <div className="mt-2 max-w-[85%] rounded-lg border border-gray-300 px-4 py-3 text-sm">
      <p className="font-medium">{isSave ? "Remember this from now on?" : "Remove this standing instruction?"}</p>
      <p className="mt-1 wrap-anywhere">{card.wording}</p>
      {isSave && card.replaces.length > 0 && (
        <p className="mt-1 text-gray-600 wrap-anywhere">It replaces: {card.replaces.join(" ")}</p>
      )}
      <div role="status">
        {done && <p className="mt-2 font-medium">{done}</p>}
        {problem && <p className="mt-2 text-red-700">{problem}</p>}
      </div>
      {!done && (
        <div className="mt-3 flex gap-3">
          <button
            type="button"
            disabled={isBusy}
            className={mainButton}
            onClick={() =>
              card.type === "save"
                ? run(() => saveInstructionProposal(card.proposalId), "Saved.")
                : run(() => removeStandingInstruction(card.instructionId), "Removed.")
            }
          >
            {isSave ? "Save" : "Remove"}
          </button>
          <button
            type="button"
            disabled={isBusy}
            className={plainButton}
            onClick={() =>
              card.type === "save"
                ? run(() => dismissInstructionProposal(card.proposalId), "Not saved.")
                : setDone("Kept.")
            }
          >
            {isSave ? "Not now" : "Keep it"}
          </button>
        </div>
      )}
    </div>
  );
}
