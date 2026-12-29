import { io } from "next/cache";
import { searchSettings } from "@/lib/knowledge/settings";
import { missingSettings } from "@/lib/settings";
import { MissingSettings } from "./missing-settings";
import { SearchForm } from "./search-form";

/** The question box, or the names of the settings it still needs. */
export async function SearchSection() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings(searchSettings);

  return (
    <section className="rounded-lg border border-gray-200 p-4 sm:p-6">
      <h2 className="font-semibold">Try a question</h2>
      {missing.length > 0 ? (
        <MissingSettings names={missing} purpose="search the policies" />
      ) : (
        <>
          <p className="mt-1 text-gray-600">
            Shows the policy sections that fit best, not a written answer. The
            score says how close the wording is in meaning, from 0 to 1.
          </p>
          <SearchForm />
        </>
      )}
    </section>
  );
}
