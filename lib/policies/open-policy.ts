import "server-only";
import { findNewerPolicy, findPolicy, type Policy } from "../context/policies";
import type { Country } from "../db/schema";
import { countryNames, documentCountryNames } from "../friendly-names";
import { readTemplate } from "../letters/read-template";
import { whyNotCopied } from "./clean-block";
import { toLetter } from "./section-letter";
import { readOutline, type Outline, type OutlineSection } from "./outline";

/** What a letter remembers about policy text that was added to it. */
export type AddedPolicy = {
  documentId: string;
  title: string;
  versionNo: number;
  /** Stands for the exact file that the text was copied from. */
  fingerprint: string;
  sections: { number: number; title: string }[];
  /** The titles of the sections that weren't added. */
  leftOut: string[];
};

/** A policy's original file, read from Drive just now. */
export type OpenPolicy = { policy: Policy; fingerprint: string; outline: Outline };

type Opened = ({ ok: true } & OpenPolicy) | { ok: false; reason: string };

/** Opens a policy that may be added to a letter for someone in this country. */
export async function openPolicy(policy: Policy, country: Country | null): Promise<Opened> {
  const problem = whyNotAllowed(policy, country);
  return problem ? { ok: false, reason: problem } : open(policy);
}

function whyNotAllowed(policy: Policy, country: Country | null): string | null {
  const { title, versionNo, isActive, indexStatus } = policy;
  if (indexStatus !== "ready") return `The policy "${title}" isn't ready to use yet.`;
  if (!isActive) return `Version ${versionNo} of the policy "${title}" isn't in use any more.`;
  return whyNotCountry(policy, country);
}

function whyNotCountry({ title, country }: Policy, wanted: Country | null): string | null {
  if (!wanted) return "The person's country must be saved first.";
  if (country === "BOTH" || country === wanted) return null;
  return `The policy "${title}" is only for ${documentCountryNames[country]}, and this person is in ${countryNames[wanted]}.`;
}

async function open(policy: Policy): Promise<Opened> {
  const read = await readTemplate(policy, "policy");
  if (!read.ok) return read;
  const { content, fingerprint } = read.template;
  return { ok: true, policy, fingerprint, outline: await readOutline(content) };
}

/**
 * Opens a policy whose text is already in the letter. An older version stays
 * until the manager agrees to the new one, but its file must be the same.
 */
export async function openAddedPolicy(added: AddedPolicy, country: Country | null): Promise<Opened> {
  const policy = await findPolicy(added.documentId);
  if (!policy) return { ok: false, reason: `The policy "${added.title}" in this letter is no longer here. Its text must be removed from the letter.` };
  const problem = whyNotCountry(policy, country);
  if (problem) return { ok: false, reason: `${problem} Its text must be removed from the letter.` };
  const opened = await open(policy);
  if (opened.ok && opened.fingerprint !== added.fingerprint) {
    return { ok: false, reason: `The file of the policy "${added.title}" was edited since its text was added to this letter. Show the manager its sections again, and ask whether to use the new text.` };
  }
  return opened;
}

/** Which policies in a letter have a newer version, in words for the manager. */
export async function describeNewer(added: AddedPolicy[]): Promise<string[]> {
  const found = await Promise.all(
    added.map(async ({ documentId, title, versionNo }) => {
      const policy = await findPolicy(documentId);
      const newer = policy && (await findNewerPolicy(policy));
      return newer && `The policy “${title}” now has version ${newer.versionNo}. This letter still has the text of version ${versionNo}.`;
    }),
  );
  return found.filter((line) => line !== undefined);
}

/** The sections with these numbers, or all of them, or why they can't be copied. */
export function chooseSections(
  { policy, outline }: OpenPolicy,
  numbers: number[] = outline.sections.map(({ number }) => number),
): { ok: true; sections: OutlineSection[] } | { ok: false; reasons: string[] } {
  const wanted = [...new Set(numbers)].sort((a, b) => a - b);
  const sections = outline.sections.filter(({ number }) => wanted.includes(number));
  const reasons = wanted
    .filter((number) => !sections.some((section) => section.number === number))
    .map((number) => `"${policy.title}" has no section ${Number.isNaN(number) ? "with that letter" : toLetter(number)}.`);
  for (const { title, blocks } of sections) {
    const problem = whyNotCopied(blocks.map(({ xml }) => xml).join(""));
    if (problem) reasons.push(`The section "${title}" of "${policy.title}" contains ${problem}, so it can't be copied exactly.`);
  }
  if (sections.length === 0 && reasons.length === 0) reasons.push(`There is no text to copy in "${policy.title}".`);
  return reasons.length > 0 ? { ok: false, reasons } : { ok: true, sections };
}
