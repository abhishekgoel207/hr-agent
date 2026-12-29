/** What the page and the server agree on. */
export const MAX_QUESTION_LENGTH = 500;

/** How many of the closest sections the LLM checks for relevance. */
export const MAX_CANDIDATES = 20;

/** The most sections one search returns. */
export const MAX_RESULTS = 5;

/**
 * Sections that score lower than this are dropped before the relevance check.
 * It is low on purpose: some right sections score 0.26, while a wrong one can
 * score 0.38, so the check decides the rest. Chosen by trying real questions on
 * the real policies. Choose it again if the embedding model changes.
 */
export const MINIMUM_SCORE = 0.2;
