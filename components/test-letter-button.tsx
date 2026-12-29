"use client";

import { createTestLetter, type TestLetterResult } from "@/app/checks/actions";
import { CheckButton, type CheckResult } from "./check-button";

/** Creates the test letter once per click, then links to it. */
export function TestLetterButton() {
  return (
    <CheckButton
      label="Create test letter"
      busyLabel="Creating…"
      run={runCheck}
    />
  );
}

async function runCheck(): Promise<CheckResult> {
  const result = await tryToCreate();
  return {
    passed: result.created,
    label: result.created ? "Created" : "Failed",
    time: result.time,
    details: result.created ? (
      <LetterLink address={result.link} />
    ) : (
      result.reason
    ),
  };
}

/** Also covers losing touch with the app itself, for example while it restarts. */
async function tryToCreate(): Promise<TestLetterResult> {
  try {
    return await createTestLetter();
  } catch {
    return {
      created: false,
      reason:
        "The app didn't answer. The letter may still have been created, so check the drafts folder before trying again.",
      time: new Date().toISOString(),
    };
  }
}

function LetterLink({ address }: { address: string }) {
  return (
    <a
      href={address}
      target="_blank"
      rel="noreferrer"
      className="font-medium underline"
    >
      Open letter
    </a>
  );
}
