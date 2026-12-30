import { createHash } from "node:crypto";

/** Stands for a file's exact content. Google Drive calls it the SHA-256 checksum. */
export function fingerprintOf(content: Uint8Array): string {
  return createHash("sha256").update(content).digest("hex");
}
