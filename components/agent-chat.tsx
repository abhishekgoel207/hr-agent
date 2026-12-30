"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loadPerson, type LoadedPerson } from "@/app/agent/actions";
import { sendChat } from "@/lib/agent/send-chat";
import { ChatMessages, type ShownMessage } from "./chat-messages";
import { MessageBox } from "./message-box";
import { RecentActivity } from "./recent-activity";
import { RecordCard } from "./record-card";
import { WaitingSection, type Waiting } from "./waiting-section";

/** What waits for the manager, and the chat with the agent. The chat lives only in this browser tab. */
export function AgentChat({ waiting }: { waiting: Waiting | null }) {
  const router = useRouter();
  const [messages, setMessages] = useState<ShownMessage[]>([]);
  const [person, setPerson] = useState<LoadedPerson | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const isBusy = step !== null;

  async function ask(chat: ShownMessage[]) {
    setMessages(chat);
    setProblem(null);
    setStep("Thinking…");
    const outcome = await sendChat(withoutNotes(chat), (update) => {
      if (update.type === "step") setStep(update.text);
      else setPerson({ record: update.record, activity: update.activity });
    });
    setStep(null);
    // The agent may have asked for an approval.
    router.refresh();
    if (outcome.type === "failed") return setProblem(outcome.reason);
    const { text, saved, pleaseCheck, cards } = outcome;
    setMessages([...chat, { role: "assistant", text, saved, pleaseCheck, cards }]);
  }

  async function choose(employeeId: string) {
    const loaded = await loadPerson(employeeId).catch(() => null);
    if (loaded) setPerson(loaded);
  }

  return (
    <>
      <WaitingSection
        waiting={waiting}
        onChoose={(id) => void choose(id)}
        onDone={(card) => {
          const id = card?.employeeId ?? person?.record.id;
          if (id) void choose(id);
        }}
        onAskForChanges={(card, comment) => {
          // While the agent is busy, the comment waits on the record for the next message.
          if (isBusy || problem !== null) return;
          const text = `Continue with ${card.name}. I asked for changes to the letter: ${comment}`;
          void ask([...messages, { role: "user", text }]);
        }}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        {person && (
          <aside className="lg:order-last">
            <RecordCard record={person.record} />
            <RecentActivity activity={person.activity} />
          </aside>
        )}
        <section className={person ? "min-w-0" : "min-w-0 lg:col-span-2"}>
          <ChatMessages
            messages={messages}
            step={step}
            problem={problem}
            onRetry={() => void ask(messages)}
          />
          <MessageBox
            isBusy={isBusy}
            // A failed message is still waiting for its answer, so it goes first.
            isBlocked={problem !== null}
            showSample={messages.length === 0}
            onSend={(text) => void ask([...messages, { role: "user", text }])}
          />
        </section>
      </div>
    </>
  );
}

/** Only the words of each side go back to the server. */
function withoutNotes(chat: ShownMessage[]) {
  return chat.map(({ role, text }) => ({ role, text }));
}
