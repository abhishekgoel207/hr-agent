import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailCheck } from "@/components/email-check";
import { EmptyMessage } from "@/components/empty-message";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = {
  title: "Checks · HR Agent",
};

/** For testing connections by hand. It isn't in the menu, and will be removed later. */
export default function ChecksPage() {
  return (
    <>
      <PageTitle title="Checks" description="Test the app's connections." />
      <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
        <EmailCheck />
      </Suspense>
    </>
  );
}
