"use client";

import { useState } from "react";
import type { DocumentKind } from "@/lib/context/schema";
import { documentKindNames } from "@/lib/friendly-names";
import { Choice } from "./choice";
import { PolicyUpload } from "./policy-upload";
import { TemplateUpload } from "./template-upload";

/** Asks for the kind first, because policies and templates are added in different ways. */
export function UploadForm() {
  const [kind, setKind] = useState<DocumentKind | "">("");
  return (
    <div className="mt-4 space-y-4">
      <div className="sm:max-w-xs">
        <Choice label="Kind" value={kind} names={documentKindNames} onChange={setKind} />
      </div>
      {/* Both stay on the page, so that changing the kind doesn't lose an upload that is still running. */}
      <div hidden={kind !== "policy"}>
        <PolicyUpload />
      </div>
      <div hidden={kind !== "template"}>
        <TemplateUpload />
      </div>
    </div>
  );
}
