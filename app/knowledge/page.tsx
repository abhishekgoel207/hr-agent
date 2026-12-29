import type { Metadata } from "next";
import { EmptyMessage } from "@/components/empty-message";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = {
  title: "Knowledge · HR Agent",
};

export default function KnowledgePage() {
  return (
    <>
      <PageTitle
        title="Knowledge"
        description="Upload the policies and templates the agent uses."
      />
      <EmptyMessage>Nothing here yet</EmptyMessage>
    </>
  );
}
