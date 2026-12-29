import "server-only";
import { z } from "zod";
import { createEmbedding } from "../ai/create-embedding";
import { EMBEDDING_MODEL } from "../ai/embedding-model";
import {
  findClosestSections,
  type PolicySection,
} from "../context/closest-sections";
import type { Country } from "../db/schema";
import { databaseCode } from "../postgres/errors";
import {
  MAX_CANDIDATES,
  MAX_QUESTION_LENGTH,
  MINIMUM_SCORE,
} from "./search-rules";
import { pickRelevant } from "./pick-relevant";

export type PolicySearch = {
  question: string;
  /** Required, so nobody sees another country's policy by mistake. */
  country: Country;
};

/** An empty list means that no policy covers the question. A failure is never an empty list. */
export type SearchResult =
  | { ok: true; sections: PolicySection[] }
  | { ok: false; reason: string };

const validSearch = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
  country: z.enum(["IN", "US"]),
});

/**
 * Finds the policy sections that address a question, for one country. The
 * database finds the closest ones, then the LLM drops those that don't fit.
 * Never logs the question or the sections.
 */
export async function searchPolicies(
  search: PolicySearch,
): Promise<SearchResult> {
  const { data } = validSearch.safeParse(search);
  if (!data) {
    return {
      ok: false,
      reason: `Type a question of up to ${MAX_QUESTION_LENGTH} characters and choose a country.`,
    };
  }

  const result = await createEmbedding(data.question);
  if (!result.ok) return result;

  const candidates = await tryToFind(data.country, result.embedding);
  if (!candidates) {
    return { ok: false, reason: "The policies can't be reached right now." };
  }
  return pickRelevant(data.question, candidates);
}

/** Returns nothing if the database can't be reached. */
async function tryToFind(
  country: Country,
  embedding: number[],
): Promise<PolicySection[] | undefined> {
  try {
    const sections = await findClosestSections({
      countries: [country, "BOTH"],
      embedding,
      embeddingModel: EMBEDDING_MODEL,
      limit: MAX_CANDIDATES,
    });
    return sections.filter(({ score }) => score >= MINIMUM_SCORE);
  } catch (error) {
    process.stderr.write(`A policy search failed (${databaseCode(error)}).\n`);
  }
}
