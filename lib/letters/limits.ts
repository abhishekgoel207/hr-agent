/** Letters are long, so reading and checking them has limits of its own. */

export const UNDERSTAND_TIME_LIMIT_MS = 90_000;
export const MAX_UNDERSTAND_TOKENS = 6_000;

export const REVIEW_TIME_LIMIT_MS = 120_000;
export const MAX_REVIEW_TOKENS = 8_000;

/** The longest letter that the LLM reads, in characters. About 40 pages. */
export const MAX_LETTER_LENGTH = 120_000;

export const FIND_TIME_LIMIT_MS = 90_000;
export const MAX_FIND_TOKENS = 10_000;

/** A longer template is read in sections of about this many characters. */
export const SECTION_LENGTH = 5_000;
