import type { Metadata } from "next";
import { Suspense } from "react";
import { AgentSection } from "@/components/agent-section";
import { EmptyMessage } from "@/components/empty-message";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = {
  title: "Agent · HR Agent",
};

export default function AgentPage() {
  return (
    <>
      <PageTitle
        title="Agent"
        description="Start an onboarding, or continue one."
      />
      <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
        <AgentSection />
      </Suspense>
    </>
  );
}
