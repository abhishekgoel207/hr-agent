import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentList } from "@/components/document-list";
import { EmptyMessage } from "@/components/empty-message";
import { PageTitle } from "@/components/page-title";
import { SearchSection } from "@/components/search-section";
import { UploadSection } from "@/components/upload-section";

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
      <div className="space-y-8">
        <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
          <UploadSection />
        </Suspense>
        <Suspense fallback={<EmptyMessage>Loading documents…</EmptyMessage>}>
          <DocumentList />
        </Suspense>
        <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
          <SearchSection />
        </Suspense>
      </div>
    </>
  );
}
