import type { ChatMessage } from "@/lib/agent/chat";
import { ColorLabel } from "./color-label";

/** A message, and under a reply, what our code really saved. */
export type ShownMessage = ChatMessage & { saved?: string[] };

type ChatMessagesProps = {
  messages: ShownMessage[];
  /** What the agent is doing now, or null when it isn't working. */
  step: string | null;
  /** Why the last message has no reply, or null when it has one. */
  problem: string | null;
  onRetry: () => void;
};

export function ChatMessages({ messages, step, problem, onRetry }: ChatMessagesProps) {
  return (
    <div className="space-y-4" role="log" aria-live="polite">
      {messages.map((message, index) => (
        <Message key={index} message={message} />
      ))}
      {step && <p className="animate-pulse text-sm text-gray-600">{step}</p>}
      {problem && (
        <div className="text-sm">
          <p>
            <ColorLabel color="red">No reply</ColorLabel> {problem} Anything
            already saved stays saved.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-gray-300 px-4 py-2 font-medium hover:bg-gray-100"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

function Message({ message }: { message: ShownMessage }) {
  const { role, text, saved = [] } = message;
  const isMine = role === "user";
  return (
    <div className={isMine ? "flex justify-end" : ""}>
      <div
        className={`w-fit max-w-[85%] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap wrap-anywhere ${isMine ? "bg-gray-900 text-white" : "bg-gray-100"}`}
      >
        <span className="sr-only">{isMine ? "You: " : "Agent: "}</span>
        {text}
      </div>
      {saved.map((line, index) => (
        <p key={index} className="mt-1 px-1 text-xs text-gray-600">
          Saved for {line}
        </p>
      ))}
    </div>
  );
}
