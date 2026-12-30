import "server-only";
import { saveOriginal } from "../composio/save-original";
import { addTemplateToConfirm, findSameTemplate } from "../context/templates";
import { fingerprintOf } from "../letters/fingerprint";
import { toDetails } from "../letters/refresh-understanding";
import { understandTemplate } from "../letters/understand-template";
import { titleFrom, type UploadEvent } from "./upload-rules";

/** Keeps a template in Drive and has the agent work out what it is for. The manager confirms it afterwards. */
export async function addTemplate(
  fileName: string,
  content: Uint8Array<ArrayBuffer>,
  report: (event: UploadEvent) => void,
): Promise<void> {
  const fingerprint = fingerprintOf(content);
  const sameTitle = await findSameTemplate(fingerprint);
  if (sameTitle) {
    return report({ type: "failed", reason: `This exact file is already here, as “${sameTitle}”.` });
  }

  report({ type: "step", text: "Saving in Google Drive…" });
  const original = await saveOriginal("template", fileName, content);
  if (!original.created) return report({ type: "failed", reason: original.reason });

  report({ type: "step", text: "The agent is reading it…" });
  const result = await understandTemplate(content);
  await addTemplateToConfirm({
    ...(result.ok
      ? toDetails(result.data, fingerprint)
      : { ...notUnderstood(fileName, result.reason), understoodFingerprint: fingerprint }),
    driveFileId: original.fileId,
  });
  report({ type: "added" });
}

/** The file is kept, and the manager can have it read again. */
function notUnderstood(fileName: string, reason: string) {
  return {
    title: titleFrom(fileName) || fileName,
    ...{ country: "BOTH" as const, employmentType: null, letterType: null, state: null },
    ...{ useWhen: null, detailsNeeded: null },
    unsureReason: `The agent couldn't read this yet. ${reason}`,
  };
}
