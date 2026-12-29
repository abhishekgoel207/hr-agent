import type { Metadata } from "next";
import { Suspense } from "react";
import { AiCheck } from "@/components/ai-check";
import { EmailCheck } from "@/components/email-check";
import { EmptyMessage } from "@/components/empty-message";
import { LetterCheck } from "@/components/letter-check";
import { PageTitle } from "@/components/page-title";
import { ReceivedEmails } from "@/components/received-emails";

export const metadata: Metadata = {
  title: "Checks · HR Agent",
};

/** For testing connections by hand. It isn't in the menu, and will be removed later. */
export default function ChecksPage() {
  return (
    <>
      <PageTitle title="Checks" description="Test the app's connections." />
      <div className="space-y-6">
        <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
          <EmailCheck />
        </Suspense>
        <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
          <LetterCheck />
        </Suspense>
        <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
          <AiCheck />
        </Suspense>
        <Suspense fallback={<EmptyMessage>Loading received emails…</EmptyMessage>}>
          <ReceivedEmails />
        </Suspense>
      </div>
    </>
  );
}
