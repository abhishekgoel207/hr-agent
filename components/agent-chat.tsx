"use client";

import { useState } from "react";
import type { OnboardingRecord } from "@/lib/agent/missing-details";
import { sendChat } from "@/lib/agent/send-chat";
import { ChatMessages, type ShownMessage } from "./chat-messages";
import { MessageBox } from "./message-box";
import { RecordCard } from "./record-card";

/** The chat with the agent. It lives only in this browser tab. */
export function AgentChat() {
  const [messages, setMessages] = useState<ShownMessage[]>([]);
  const [record, setRecord] = useState<OnboardingRecord | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const isBusy = step !== null;

  async function ask(chat: ShownMessage[]) {
    setMessages(chat);
    setProblem(null);
    setStep("Thinking…");
    const outcome = await sendChat(withoutNotes(chat), (update) => {
      if (update.type === "step") setStep(update.text);
      else setRecord(update.record);
    });
    setStep(null);
    if (outcome.type === "failed") return setProblem(outcome.reason);
    const { text, saved, pleaseCheck, cards } = outcome;
    setMessages([...chat, { role: "assistant", text, saved, pleaseCheck, cards }]);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      {record && (
        <aside className="lg:order-last">
          <RecordCard record={record} />
        </aside>
      )}
      <section className={record ? "min-w-0" : "min-w-0 lg:col-span-2"}>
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
  );
}

/** Only the words of each side go back to the server. */
function withoutNotes(chat: ShownMessage[]) {
  return chat.map(({ role, text }) => ({ role, text }));
}
