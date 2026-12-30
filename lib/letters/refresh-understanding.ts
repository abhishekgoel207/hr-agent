import "server-only";
import { saveUnderstanding, type Template } from "../context/templates";
import { documentCountryNames, employmentTypeNames } from "../friendly-names";
import type { CurrentTemplate } from "./read-template";
import { understandTemplate, type Understanding } from "./understand-template";

type Refreshed =
  /** Its purpose is the same as when the manager confirmed it. */
  | { ok: true; template: Template; hasChanged: boolean }
  | { ok: false; reason: string };

/** Reads a template again if its file changed since it was last understood. */
export async function refreshUnderstanding(
  template: Template,
  { content, fingerprint }: CurrentTemplate,
): Promise<Refreshed> {
  if (template.understoodFingerprint === fingerprint) {
    return { ok: true, template, hasChanged: false };
  }
  const { letterType, country, state, employmentType, useWhen, detailsNeeded } = template;
  const result = await understandTemplate(content, {
    letterType: letterType ?? "",
    country,
    state: state ?? "",
    employmentType: employmentType ?? "either",
    useWhen: useWhen ?? "",
    detailsNeeded: detailsNeeded ?? [],
  });
  if (!result.ok) return { ok: false, reason: `The template "${template.title}" was edited, and couldn't be read again. ${result.reason}` };

  const now = toDetails(result.data, fingerprint);
  const isSamePurpose =
    now.letterType.toLowerCase() === letterType?.toLowerCase() &&
    now.country === country &&
    now.employmentType === employmentType;
  if (!isSamePurpose) {
    await saveUnderstanding(
      template.id,
      { ...now, title: template.title, unsureReason: describeEdit(template, now.unsureReason) },
      false,
    );
    return {
      ok: false,
      reason: `The template "${template.title}" was edited and now looks like it is for something else. The manager must check its row on the Knowledge page and press "Looks right" before it can be used.`,
    };
  }
  // What the manager confirmed stays, and only the head start is brought up to date.
  const upToDate = {
    detailsNeeded: now.detailsNeeded,
    understoodFingerprint: fingerprint,
  };
  await saveUnderstanding(template.id, upToDate, true);
  return { ok: true, template: { ...template, ...upToDate }, hasChanged: true };
}

function describeEdit(
  { letterType, country, employmentType }: Template,
  unsureReason: string | null,
): string {
  const type = employmentType ? employmentTypeNames[employmentType] : "Either";
  const before = `${letterType}, ${documentCountryNames[country]}, ${type}`;
  return `This file was edited since you confirmed it as: ${before}. ${unsureReason ?? ""}`.trim();
}

/** The understanding as the database keeps it. */
export function toDetails(understanding: Understanding, fingerprint: string) {
  const { title, letterType, country, state, employmentType, useWhen } = understanding;
  return {
    ...{ letterType, country, useWhen, detailsNeeded: understanding.detailsNeeded },
    state: state.trim() || null,
    employmentType: employmentType === "either" ? null : employmentType,
    unsureReason: understanding.unsureReason.trim() || null,
    understoodFingerprint: fingerprint,
    title: title.replace(/\s+/g, " "),
  };
}
