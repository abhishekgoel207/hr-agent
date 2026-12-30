import type { ChatMessage } from "@/lib/agent/chat";
import type { InstructionCard as Card } from "@/lib/instructions/instruction";
import { ColorLabel } from "./color-label";
import { InstructionCard } from "./instruction-card";

/** A message, and under a reply, what our code really saved and what to check in a letter. */
export type ShownMessage = ChatMessage & { saved?: string[]; pleaseCheck?: string[]; cards?: Card[] };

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

/** Makes links to Google Docs clickable. Any other address stays plain text. */
function TextWithLinks({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/docs\.google\.com\/document\/d\/[\w-]+(?:\/edit)?)/);
  return parts.map((part, index) =>
    // Splitting this way puts every address at an odd place.
    index % 2 === 1 ? (
      <a key={index} href={part} target="_blank" rel="noreferrer" className="underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

function Message({ message }: { message: ShownMessage }) {
  const { role, text, saved = [], pleaseCheck = [], cards = [] } = message;
  const isMine = role === "user";
  return (
    <div className={isMine ? "flex justify-end" : ""}>
      <div
        className={`w-fit max-w-[85%] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap wrap-anywhere ${isMine ? "bg-gray-900 text-white" : "bg-gray-100"}`}
      >
        <span className="sr-only">{isMine ? "You: " : "Agent: "}</span>
        <TextWithLinks text={text} />
      </div>
      {pleaseCheck.length > 0 && (
        <div className="mt-2 max-w-[85%] rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm">
          <p className="font-medium">Please check</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {pleaseCheck.map((point, index) => (
              <li key={index} className="wrap-anywhere">{point}</li>
            ))}
          </ul>
        </div>
      )}
      {cards.map((card, index) => (
        <InstructionCard key={index} card={card} />
      ))}
      {saved.map((line, index) => (
        <p key={index} className="mt-1 px-1 text-xs text-gray-600">
          Saved for {line}
        </p>
      ))}
    </div>
  );
}
