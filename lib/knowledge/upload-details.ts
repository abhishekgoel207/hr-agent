import { z } from "zod";
import { documentCountry, documentKind } from "../context/schema";
import { MAX_TITLE_LENGTH } from "./upload-rules";

const file = {
  fileName: z.string().min(1).max(255),
  /** In bytes, as the browser sees it. Shows whether the whole file arrived. */
  fileSize: z.int().min(0),
};

const [policy, template] = documentKind.enumValues;

const uploadDetails = z.discriminatedUnion("kind", [
  z.object({
    ...file,
    kind: z.literal(policy),
    title: z
      .string()
      .transform((title) => title.replace(/\s+/g, " ").trim())
      .pipe(z.string().min(1).max(MAX_TITLE_LENGTH)),
    country: z.enum(documentCountry.enumValues),
    /** The version the person agreed to replace, or 0 if they weren't asked. */
    confirmedVersion: z.int().min(0),
  }),
  // The agent works out the rest.
  z.object({ ...file, kind: z.literal(template) }),
]);

export type UploadDetails = z.infer<typeof uploadDetails>;
export type PolicyDetails = Extract<UploadDetails, { kind: "policy" }>;

/** Reads what the form sent along with the file. Returns nothing if any of it isn't valid. */
export function readUploadDetails(header: string | null): UploadDetails | null {
  try {
    const { data } = uploadDetails.safeParse(
      JSON.parse(decodeURIComponent(header ?? "")),
    );
    return data ?? null;
  } catch {
    return null;
  }
}
