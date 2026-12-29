import type { Metadata } from "next";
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
        description="Start an onboarding and approve letters."
      />
      <EmptyMessage>Nothing here yet</EmptyMessage>
    </>
  );
}
