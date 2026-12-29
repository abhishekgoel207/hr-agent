"use client";

import { useState, type FormEvent } from "react";
import { tryQuestion } from "@/app/knowledge/actions";
import type { Country } from "@/lib/db/schema";
import { countryNames } from "@/lib/friendly-names";
import type { PolicySearch, SearchResult } from "@/lib/knowledge/search-policies";
import { MAX_QUESTION_LENGTH } from "@/lib/knowledge/search-rules";
import { Choice, inputStyle } from "./choice";
import { SearchResults } from "./search-results";

/** Asks one question about the policies of one country. */
export function SearchForm() {
  const [question, setQuestion] = useState("");
  const [country, setCountry] = useState<Country | "">("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!country || isBusy) return;
    setResult(null);
    setIsBusy(true);
    setResult(await askServer({ question, country }));
    setIsBusy(false);
  }

  return (
    <>
      <form onSubmit={search} className="mt-4">
        <fieldset disabled={isBusy} className="space-y-4">
          <label className="block text-sm">
            <span className="font-medium">Question</span>
            <input
              type="text"
              required
              pattern=".*\S.*"
              title="Type a question."
              maxLength={MAX_QUESTION_LENGTH}
              value={question}
              onChange={(event) => {
                setQuestion(event.target.value);
                setResult(null);
              }}
              className={inputStyle}
            />
          </label>
          <Choice
            label="Country"
            value={country}
            names={countryNames}
            onChange={(chosen) => {
              setCountry(chosen);
              setResult(null);
            }}
          />
          <button
            type="submit"
            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:bg-gray-500"
          >
            {isBusy ? "Searching…" : "Search"}
          </button>
        </fieldset>
      </form>
      <div role="status">{result && <SearchResults result={result} />}</div>
    </>
  );
}

/** Also covers losing touch with the app itself, for example while it restarts. */
async function askServer(search: PolicySearch): Promise<SearchResult> {
  try {
    return await tryQuestion(search);
  } catch {
    return {
      ok: false,
      reason: "The app didn't answer. Reload the page and try again.",
    };
  }
}
