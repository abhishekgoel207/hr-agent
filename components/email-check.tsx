import { io } from "next/cache";
import { getSetting, missingSettings } from "@/lib/composio/settings";
import { TestEmailButton } from "./test-email-button";

/** The email test, or the names of the settings it still needs. */
export async function EmailCheck() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings();

  return (
    <section className="rounded-lg border border-gray-200 p-4 sm:p-6">
      <h2 className="font-semibold">Email</h2>
      {missing.length > 0 ? (
        <MissingSettings names={missing} />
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

function MissingSettings({ names }: { names: string[] }) {
  return (
    <>
      <p className="mt-1 text-gray-600">Add these settings to send a test email:</p>
      <ul className="mt-2 list-disc pl-5">
        {names.map((name) => (
          <li key={name}>
            <code className="text-sm">{name}</code>
          </li>
        ))}
      </ul>
    </>
  );
}
