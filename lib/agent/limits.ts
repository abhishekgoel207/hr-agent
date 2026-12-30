/** The agent's own limits. The buttons on /checks have theirs in lib/ai/limits.ts. */

/** The most times the LLM may be asked for one message. */
export const MAX_AGENT_STEPS = 18;

/** The longest one message may take, tools included. */
export const AGENT_TIME_LIMIT_MS = 120_000;

/** The longest one message may take when a letter is read or drafted. */
export const DRAFTING_TIME_LIMIT_MS = 6 * 60_000;

/** How often a letter may be tried for one message, corrections included. */
export const MAX_DRAFT_TRIES = 5;

/** The longest output of one step, in tokens. The model's thinking counts towards it. */
export const MAX_STEP_TOKENS = 6_000;

/** The longest message from the manager, in characters. */
export const MAX_MESSAGE_LENGTH = 2_000;

export const MAX_REPLY_LENGTH = 20_000;

/** The longest chat, counting both sides. */
export const MAX_MESSAGES = 60;
