"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Outcome } from "@/lib/approvals/with-claim";

/** Runs one button of an item at a time. The page then shows what is saved now. */
export function usePress(onDone: (note: string) => void) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function press(action: () => Promise<Outcome>, afterwards?: () => void) {
    setIsBusy(true);
    setProblem(null);
    try {
      const outcome = await action();
      if (outcome.ok) {
        onDone(outcome.note);
        afterwards?.();
      } else {
        setProblem(outcome.reason);
      }
    } catch {
      // Also covers losing touch with the app itself, for example while it restarts.
      setProblem("The app didn't answer. Reload the page to see what was saved before you press again.");
    }
    router.refresh();
    setIsBusy(false);
  }

  return { isBusy, problem, press };
}

export type Press = ReturnType<typeof usePress>["press"];
