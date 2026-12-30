"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkForReplies } from "@/app/agent/actions";
import type { Outcome } from "@/lib/approvals/with-claim";
import type { LeftAlone, WaitingCard as Card } from "@/lib/waiting/waiting-card";
import { plainButton } from "./button-styles";
import { LocalTime } from "./local-time";
import { WaitingCard } from "./waiting-card";

export type Waiting = { cards: Card[]; leftAlone: LeftAlone[] };

type WaitingSectionProps = {
  /** Null when the list can't be loaded. */
  waiting: Waiting | null;
  onChoose: (employeeId: string) => void;
  /** After a button was handled, so that the rest of the page shows what is saved now. */
  onDone: (card: Card | null) => void;
  /** After "Ask for changes", so that the agent picks up the comment in the chat. */
  onAskForChanges: (card: Card, comment: string) => void;
};

/** Everything that only the manager can settle, oldest first. */
export function WaitingSection({ waiting, onChoose, onDone, onAskForChanges }: WaitingSectionProps) {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<Outcome | null>(null);
  // Stays readable after the item itself has gone.
  const [lastNote, setLastNote] = useState<string | null>(null);

  async function check() {
    setIsChecking(true);
    setResult(null);
    try {
      setResult(await checkForReplies());
    } catch {
      setResult({ ok: false, reason: "The app didn't answer. Try again." });
    }
    setIsChecking(false);
    router.refresh();
    onDone(null);
  }

  return (
    <section className="mb-8 rounded-lg border border-gray-200 p-4 text-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Waiting for you</h2>
        <button type="button" disabled={isChecking} onClick={() => void check()} className={plainButton}>
          {isChecking ? "Checking…" : "Check for new replies"}
        </button>
      </div>
      <div role="status">
        {result && <p className={`mt-2 ${result.ok ? "text-gray-600" : "text-red-700"}`}>{result.ok ? result.note : result.reason}</p>}
        {lastNote && <p className="mt-2 font-medium">{lastNote}</p>}
      </div>
      {!waiting && <p className="mt-3 text-gray-600">This list can&apos;t be loaded right now. Please try again.</p>}
      {waiting?.cards.length === 0 && <p className="mt-3 text-gray-600">Nothing is waiting for you</p>}
      <div className="mt-4 space-y-4">
        {waiting?.cards.map((card) => (
          <WaitingCard
            key={card.id}
            card={card}
            onChoose={() => onChoose(card.employeeId)}
            onDone={(note) => {
              setLastNote(`${card.name}: ${note}`);
              onDone(card);
            }}
            onAskForChanges={(comment) => onAskForChanges(card, comment)}
          />
        ))}
      </div>
      {waiting && waiting.leftAlone.length > 0 && (
        <details className="mt-4 text-gray-600">
          <summary className="cursor-pointer">Emails the agent left alone this week</summary>
          <ul className="mt-2 space-y-1">
            {waiting.leftAlone.map(({ id, sender, outcome, sentAt }) => (
              <li key={id} className="wrap-anywhere">
                {sender} · {outcome} · <LocalTime time={sentAt} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
