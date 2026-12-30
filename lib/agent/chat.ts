import { z } from "zod";
import type { InstructionCard } from "../instructions/instruction";
import { MAX_MESSAGE_LENGTH, MAX_MESSAGES, MAX_REPLY_LENGTH } from "./limits";
import type { ActivityLine } from "../waiting/activity-line";
import type { OnboardingRecord } from "./missing-details";

const chat = z
  .array(
    z.discriminatedUnion("role", [
      z.object({
        role: z.literal("user"),
        text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
      }),
      z.object({
        role: z.literal("assistant"),
        text: z.string().trim().min(1).max(MAX_REPLY_LENGTH),
      }),
    ]),
  )
  .min(1)
  .max(MAX_MESSAGES)
  .refine((messages) => messages.at(-1)?.role === "user");

/** The manager's messages and the agent's replies. Nothing else ever comes from the browser. */
export type ChatMessage = z.infer<typeof chat>[number];

/** What the server reports while the agent works, one per line. */
export type AgentUpdate =
  | { type: "step"; text: string }
  /** Read from the database after a tool used this person. */
  | { type: "record"; record: OnboardingRecord; activity: ActivityLine[] }
  /** What was saved and what to check come from our code, not from what the LLM says. */
  | { type: "reply"; text: string; saved: string[]; pleaseCheck: string[]; cards: InstructionCard[] }
  | { type: "failed"; reason: string };

/** Reads a chat from the browser. Returns nothing if any of it isn't valid. */
export function readChat(body: unknown): ChatMessage[] | null {
  const { messages } = (body ?? {}) as { messages?: unknown };
  return chat.safeParse(messages).data ?? null;
}
