import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentList } from "@/components/document-list";
import { EmptyMessage } from "@/components/empty-message";
import { InstructionSection } from "@/components/instruction-section";
import { PageTitle } from "@/components/page-title";
import { SearchSection } from "@/components/search-section";
import { TemplateSection } from "@/components/template-section";
import { UploadSection } from "@/components/upload-section";

export const metadata: Metadata = {
  title: "Knowledge · HR Agent",
};

export default function KnowledgePage() {
  return (
    <>
      <PageTitle
        title="Knowledge"
        description="The policies, templates and standing instructions the agent uses."
      />
      <div className="space-y-8">
        <Suspense fallback={<EmptyMessage>Checking the settings…</EmptyMessage>}>
          <UploadSection />
        </Suspense>
        <Suspense fallback={<EmptyMessage>Loading standing instructions…</EmptyMessage>}>
          <InstructionSection />
        </Suspense>
        <Suspense>
          <TemplateSection />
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
