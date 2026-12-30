import { sendEvent, sendEvents } from "@/lib/events/send";
import { addPolicy } from "@/lib/knowledge/add-policy";
import { addTemplate } from "@/lib/knowledge/add-template";
import { uploadSettings } from "@/lib/knowledge/settings";
import { readUploadDetails } from "@/lib/knowledge/upload-details";
import {
  DETAILS_HEADER,
  MAX_FILE_BYTES,
  TOO_LARGE,
  type UploadEvent,
} from "@/lib/knowledge/upload-rules";
import { isWordFile } from "@/lib/knowledge/word-file";
import { databaseCode } from "@/lib/postgres/errors";
import { missingSettings } from "@/lib/settings";
import { hasPassword } from "@/lib/shared-password";

/**
 * Takes one Word file from the Knowledge page. The body is the file itself. Its
 * details are in a header, which also stops other websites from sending files here.
 */
export async function POST(request: Request): Promise<Response> {
  // Checked here too, so this never relies on proxy.ts alone.
  if (!hasPassword(request.headers)) {
    return refuse(401, "Reload the page and enter the password.");
  }
  const missing = missingSettings(uploadSettings);
  if (missing.length > 0) {
    return refuse(503, `Missing settings: ${missing.join(", ")}.`);
  }
  const details = readUploadDetails(request.headers.get(DETAILS_HEADER));
  if (!details) {
    return refuse(400, "Fill in every field, then try again.");
  }

  if (details.fileSize > MAX_FILE_BYTES) return refuse(413, TOO_LARGE);
  const content = new Uint8Array(await request.arrayBuffer());
  // Next.js cuts a larger body short and corrects its stated size, so compare with the browser's.
  if (content.length === 0 || content.length !== details.fileSize) {
    return refuse(400, "The file didn't arrive complete. Try again.");
  }
  if (!(await isWordFile(content))) {
    return refuse(
      415,
      "This isn't a Word document (.docx). PDFs, older .doc files and files with a password can't be used.",
    );
  }
  return sendEvents<UploadEvent>(
    (report) =>
      details.kind === "template"
        ? addTemplate(details.fileName, content, report)
        : addPolicy(details, content, report),
    describeFailure,
  );
}

function refuse(status: number, reason: string): Response {
  return sendEvent(status, { type: "failed", reason } satisfies UploadEvent);
}

function describeFailure(error: unknown): UploadEvent {
  process.stderr.write(`An upload failed (${databaseCode(error)}).\n`);
  return {
    type: "failed",
    reason: "The database didn't answer. Try again in a minute.",
  };
}
