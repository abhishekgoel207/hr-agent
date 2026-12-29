import { inspect } from "node:util";
import { io } from "next/cache";
import { missingSettings, receivingSettings } from "@/lib/composio/settings";
import { listReceivedEmails } from "@/lib/db/received-emails";
import { EmptyMessage } from "./empty-message";
import { MissingSettings } from "./missing-settings";
import { ReceivedEmailTable } from "./received-email-table";

/** The latest emails that Composio told us about. */
export async function ReceivedEmails() {
  // Waits for a real visit, so nothing below is saved into the page when the app is built.
  await io();
  const missing = missingSettings(receivingSettings);

  return (
    <section className="rounded-lg border border-gray-200 p-4 sm:p-6">
      <h2 className="font-semibold">Received emails</h2>
      {missing.length > 0 ? (
        <MissingSettings names={missing} purpose="receive email" />
      ) : (
        <p className="mt-1 text-gray-600">
          The latest 10 that reached the HR inbox. Reload the page to see new
          ones.
        </p>
      )}
      <div className="mt-4">
        <EmailList />
      </div>
    </section>
  );
}

async function EmailList() {
  const emails = await tryToListEmails();
  if (!emails) {
    return (
      <EmptyMessage>
        {"We can't load received emails right now. Please try again."}
      </EmptyMessage>
    );
  }
  if (emails.length === 0) {
    return <EmptyMessage>Nothing received yet</EmptyMessage>;
  }
  return <ReceivedEmailTable emails={emails} />;
}

/** Returns nothing if the database can't be reached. */
async function tryToListEmails() {
  try {
    return await listReceivedEmails();
  } catch (error) {
    // Terminal only. In development, console.error would also reach the browser.
    process.stderr.write(`Couldn't load received emails: ${inspect(error)}\n`);
  }
}
