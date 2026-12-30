import "server-only";
import type { Template } from "../context/templates";
import type { EmployeeRecord } from "../db/employee-record";
import { countryNames, documentCountryNames, employmentTypeNames } from "../friendly-names";
import { canDraftType } from "./letter-types";
import { readTemplate, type CurrentTemplate } from "./read-template";
import { refreshUnderstanding } from "./refresh-understanding";
import { findHiddenContent, openLetter, type WordLetter } from "./word-letter";

/** A template as it is in Drive now, read and ready to fill. */
export type OpenTemplate = {
  template: Template;
  current: CurrentTemplate;
  letter: WordLetter;
  /** Whether it was edited since the last time it was read. */
  hasChanged: boolean;
};

type Opened = ({ ok: true } & OpenTemplate) | { ok: false; reason: string };

/** Downloads a confirmed template and brings what is known about it up to date. */
export async function openTemplate(template: Template): Promise<Opened> {
  const read = await readTemplate(template);
  if (!read.ok) return read;

  const letter = await openLetter(read.template.content);
  if (findHiddenContent(letter).hasTrackedChanges) {
    return {
      ok: false,
      reason: `The template "${template.title}" has tracked changes, so it isn't clear which wording counts. Open it in Drive, accept or reject them all, then try again.`,
    };
  }
  const refreshed = await refreshUnderstanding(template, read.template);
  if (!refreshed.ok) return refreshed;
  return { ...refreshed, current: read.template, letter };
}

/** Why a template can't be used for this person, or null when it can. */
export function whyNotFor(
  { title, letterType, country, employmentType, isActive }: Template,
  person: Pick<EmployeeRecord, "country" | "employmentType">,
): string | null {
  if (!isActive) return `"${title}" isn't confirmed. The manager can confirm it on the Knowledge page.`;
  if (!canDraftType(letterType)) {
    return `"${title}" is a ${letterType?.toLowerCase()}. Only joining letters can be drafted so far.`;
  }
  if (!person.country || !person.employmentType) {
    return "The person's country and employment type must be saved first.";
  }
  if (country !== "BOTH" && country !== person.country) {
    return `"${title}" is for ${documentCountryNames[country]}, and this person is in ${countryNames[person.country]}.`;
  }
  if (employmentType && employmentType !== person.employmentType) {
    return `"${title}" is for ${employmentTypeNames[employmentType].toLowerCase()} people, and this person is ${employmentTypeNames[person.employmentType].toLowerCase()}.`;
  }
  return null;
}
