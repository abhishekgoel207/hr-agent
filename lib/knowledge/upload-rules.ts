/** What the page and the server agree on. Nothing here is secret. */

/**
 * The largest file, in bytes. Next.js passes on at most 10 MB when proxy.ts is
 * in use, so the file is sent alone, with its details in a header.
 */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const TOO_LARGE = "This file is larger than 10 MB. Choose a smaller one.";

/** The header that carries the details of the file. */
export const DETAILS_HEADER = "X-Document-Details";

export const MAX_TITLE_LENGTH = 200;

/** Turns "time_off-policy.docx" into "time off-policy". */
export function titleFrom(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_\s]+/g, " ")
    .trim()
    .slice(0, MAX_TITLE_LENGTH);
}

/** What the server reports while it works, one per line. */
export type UploadEvent =
  | { type: "step"; text: string }
  /** The document is already here. Nothing was saved, and the page must ask first. */
  | { type: "confirm"; latestVersion: number }
  | { type: "done"; versionNo: number }
  /** A template that waits for the manager's "Looks right". */
  | { type: "added" }
  | { type: "failed"; reason: string };
