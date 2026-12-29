import { io } from "next/cache";
import {
  getSetting,
  missingSettings,
  sendingSettings,
} from "@/lib/composio/settings";
import { MissingSettings } from "./missing-settings";
import { TestEmailButton } from "./test-email-button";

/** The email test, or the names of the settings it still needs. */
export async function EmailCheck() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings(sendingSettings);

  return (
    <section className="rounded-lg border border-gray-200 p-4 sm:p-6">
      <h2 className="font-semibold">Send a test email</h2>
      {missing.length > 0 ? (
        <MissingSettings names={missing} purpose="send a test email" />
      ) : (
        <>
          <p className="mt-1 mb-4 text-gray-600">
            Sends a short message from the HR mailbox to{" "}
            <span className="break-words text-gray-900">
              {getSetting("TEST_EMAIL")}
            </span>
            .
          </p>
          <TestEmailButton />
        </>
      )}
    </section>
  );
}
