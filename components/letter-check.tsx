import { io } from "next/cache";
import { draftsFolder } from "@/lib/composio/drive-folders";
import { letterSettings, missingSettings } from "@/lib/composio/settings";
import { MissingSettings } from "./missing-settings";
import { TestLetterButton } from "./test-letter-button";

/** The Google Drive test, or the names of the settings it still needs. */
export async function LetterCheck() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings(letterSettings);

  return (
    <section className="rounded-lg border border-gray-200 p-4 sm:p-6">
      <h2 className="font-semibold">Create a test letter</h2>
      {missing.length > 0 ? (
        <MissingSettings names={missing} purpose="create a test letter" />
      ) : (
        <>
          <p className="mt-1 mb-4 text-gray-600">
            Saves a short letter for a made-up person in the HR account&apos;s
            Google Drive, in the folder{" "}
            <span className="text-gray-900">{draftsFolder.name}</span>.
          </p>
          <TestLetterButton />
        </>
      )}
    </section>
  );
}
