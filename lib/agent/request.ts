import type { OpenTemplate } from "../letters/open-template";
import type { Place } from "../letters/places";
import type { EmployeeRecord } from "../db/employee-record";
import type { Instruction, InstructionCard } from "../instructions/instruction";
import type { OpenPolicy } from "../policies/open-policy";
import type { ChatMessage } from "./chat";
import type { TimeBudget } from "./time-budget";
import { describePay, type Pay } from "../pay";

/** What the tools know about the request they run in. */
export type AgentRequest = {
  id: string;
  messages: ChatMessage[];
  /** What was really saved while answering, in plain words. Filled in by the tools. */
  saved: string[];
  /** What the manager must look at in a letter from this request. Shown by our code. */
  pleaseCheck: string[];
  /** Templates read in this request, by ID. They are forgotten afterwards. */
  templates: Map<string, OpenTemplate & { places: Place[] }>;
  /** Policies whose sections were read in this request, by ID. */
  policies: Map<string, OpenPolicy>;
  /** A second reader's mistakes are sent back only once. */
  hasCorrectedLetter: boolean;
  draftTries: number;
  time: TimeBudget;
  /** Every saved standing instruction, as it was when the message came in. */
  instructions: Instruction[];
  /** The person whose record was read or saved last. */
  person: EmployeeRecord | null;
  /** Buttons to show under the reply. */
  cards: InstructionCard[];
  hasNotedUse: boolean;
};

/**
 * Whether an earlier reply showed this pay in full. The last message is always
 * the manager's, so they have had the chance to correct it.
 */
export function hasRepeatedPay({ messages }: AgentRequest, pay: Pay): boolean {
  const words = plain(describePay(pay));
  return messages.some(
    ({ role, text }) => role === "assistant" && plain(text).includes(words),
  );
}

/** Evens out spaces, capital letters and Markdown stars. */
function plain(text: string): string {
  return text.replaceAll("*", "").replace(/\s+/g, " ").toLowerCase();
}
