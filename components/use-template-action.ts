"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult } from "@/app/knowledge/actions";

/** Runs one change to the templates at a time, then shows what is saved now. */
export function useTemplateAction() {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(action: () => Promise<ActionResult>) {
    setIsBusy(true);
    setProblem(null);
    try {
      const { reason } = await action();
      setProblem(reason);
      if (!reason) router.refresh();
    } catch {
      // Also covers losing touch with the app itself, for example while it restarts.
      setProblem("The app didn't answer. Reload the page and try again.");
    }
    setIsBusy(false);
  }

  return { isBusy, problem, run };
}
