"use server";

import { findProblem } from "@/lib/find-problem";
import {
  searchPolicies,
  type PolicySearch,
  type SearchResult,
} from "@/lib/knowledge/search-policies";
import { searchSettings } from "@/lib/knowledge/settings";

/** Runs a search from the Knowledge page. */
export async function tryQuestion(search: PolicySearch): Promise<SearchResult> {
  const reason = await findProblem(searchSettings);
  return reason ? { ok: false, reason } : searchPolicies(search);
}
