/** The longest any AI call may take, tools included. */
export const TIME_LIMIT_MS = 60_000;

/** The longest answer, in tokens. The model's own thinking counts towards it. */
export const MAX_ANSWER_TOKENS = 4_000;

/** The most times the LLM may be asked while it uses tools for one question. */
export const MAX_STEPS = 5;

/** One try per call, and no record of what was asked or answered. */
export const callRules = { maxRetries: 0, telemetry: { isEnabled: false } };
