import { z } from "zod";
import {
  documentCountry,
  documentEmploymentType,
  documentKind,
} from "../context/schema";
import { MAX_TITLE_LENGTH } from "./upload-rules";

const shared = {
  title: z
    .string()
    .transform((title) => title.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(MAX_TITLE_LENGTH)),
  country: z.enum(documentCountry.enumValues),
  fileName: z.string().min(1).max(255),
  /** In bytes, as the browser sees it. Shows whether the whole file arrived. */
  fileSize: z.int().min(0),
  /** The version the person agreed to replace, or 0 if they weren't asked. */
  confirmedVersion: z.int().min(0),
};

const [policy, template] = documentKind.enumValues;

const uploadDetails = z.discriminatedUnion("kind", [
  z.object({
    ...shared,
    kind: z.literal(policy),
    employmentType: z.null(),
  }),
  z.object({
    ...shared,
    kind: z.literal(template),
    employmentType: z.enum(documentEmploymentType.enumValues),
  }),
]);

export type UploadDetails = z.infer<typeof uploadDetails>;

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
