import { io } from "next/cache";
import { uploadSettings } from "@/lib/knowledge/settings";
import { missingSettings } from "@/lib/settings";
import { MissingSettings } from "./missing-settings";
import { UploadForm } from "./upload-form";

/** The upload form, or the names of the settings it still needs. */
export async function UploadSection() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings(uploadSettings);

  return (
    <section className="rounded-lg border border-gray-200 p-4 sm:p-6">
      <h2 className="font-semibold">Upload a document</h2>
      {missing.length > 0 ? (
        <MissingSettings names={missing} purpose="upload documents" />
      ) : (
        <UploadForm />
      )}
    </section>
  );
}
