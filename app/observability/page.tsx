import type { Metadata } from "next";
import { EmptyMessage } from "@/components/empty-message";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = {
  title: "Observability · HR Agent",
};

export default function ObservabilityPage() {
  return (
    <>
      <PageTitle
        title="Observability"
        description="See what the agent did for each candidate, and why."
      />
      <EmptyMessage>Nothing here yet</EmptyMessage>
    </>
  );
}
