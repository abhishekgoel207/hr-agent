export const UNDERSTAND_REPLY_TIME_LIMIT_MS = 90_000;
export const MAX_UNDERSTAND_REPLY_TOKENS = 5_000;
export const WRITE_REPLY_TIME_LIMIT_MS = 60_000;
export const MAX_WRITE_REPLY_TOKENS = 3_000;

/** The longest reply that is read, in characters. A longer one goes to the manager. */
export const MAX_REPLY_TEXT = 12_000;

/** The most emails the agent sends one person by itself in a day. */
export const MAX_AUTOMATIC_A_DAY = 3;
