import "server-only";
import { z } from "zod";
import { documentCountry, documentEmploymentType } from "../context/schema";
import {
  confirmTemplates,
  findTemplate,
  removeUnconfirmed,
  reopenTemplate,
  saveUnderstanding,
} from "../context/templates";
import { readTemplate } from "../letters/read-template";
import { toDetails } from "../letters/refresh-understanding";
import { understandTemplate } from "../letters/understand-template";

const line = (max: number) =>
  z.string().transform((text) => text.replace(/\s+/g, " ").trim()).pipe(z.string().min(1).max(max));

const confirmed = z
  .array(
    z.object({
      id: z.uuid(),
      title: line(200),
      letterType: line(100),
      country: z.enum(documentCountry.enumValues),
      state: z.string().trim().max(100).nullable().transform((state) => state || null),
      employmentType: z.enum(documentEmploymentType.enumValues).nullable(),
      useWhen: line(300),
    }),
  )
  .min(1)
  .max(100);

/** Each returns why it didn't work, or null when it did. */

export async function confirmFromPage(rows: unknown): Promise<string | null> {
  const { data } = confirmed.safeParse(rows);
  if (!data) return "Fill in the title, type of letter and “Use this when” in every row.";

  const names = data.map(({ title, country, employmentType }) => `${title.toLowerCase()}|${country}|${employmentType}`);
  const twice = data.find((_, index) => names.indexOf(names[index]) !== index);
  if (twice) return `Two rows are called “${twice.title}”. Give each one a title of its own.`;
  await confirmTemplates(data);
  return null;
}

/** Has the agent read a template that it couldn't read before. */
export async function readFromDriveAgain(id: string): Promise<string | null> {
  const template = await findTemplate(id);
  if (!template || template.confirmedAt) return "This row has changed. Reload the page.";
  const read = await readTemplate(template);
  if (!read.ok) return read.reason;
  const result = await understandTemplate(read.template.content);
  if (!result.ok) return result.reason;
  await saveUnderstanding(id, toDetails(result.data, read.template.fingerprint), false);
  return null;
}

export async function reopenFromPage(id: string): Promise<string | null> {
  await reopenTemplate(id);
  return null;
}

export async function removeFromPage(id: string): Promise<string | null> {
  await removeUnconfirmed(id);
  return null;
}
