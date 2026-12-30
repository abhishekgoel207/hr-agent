import "server-only";
import { and, asc, desc, eq, getColumns, isNotNull, isNull, ne } from "drizzle-orm";
import { getContextDb } from ".";
import { retireOthers } from "./activate-document";
import { isSameDocument } from "./documents";
import { document } from "./schema";

type Row = typeof document.$inferSelect;

/** What is saved about a template. Its wording is never here: it is read from Drive every time. */
export type Template = Omit<Row, "kind" | "indexStatus" | "updatedAt">;

/** What the agent understood about a template, and the manager may correct. */
export type TemplateDetails = Pick<
  Row,
  "title" | "country" | "employmentType" | "letterType" | "state" | "useWhen"
>;

export type ConfirmedDetails = TemplateDetails & {
  id: string;
  letterType: string;
  useWhen: string;
};

const all = getColumns(document);
const columns = {
  ...{ id: all.id, title: all.title, country: all.country, state: all.state },
  ...{ employmentType: all.employmentType, letterType: all.letterType, useWhen: all.useWhen },
  ...{ detailsNeeded: all.detailsNeeded, unsureReason: all.unsureReason },
  ...{ driveFileId: all.driveFileId, understoodFingerprint: all.understoodFingerprint },
  ...{ versionNo: all.versionNo, isActive: all.isActive },
  ...{ confirmedAt: all.confirmedAt, createdAt: all.createdAt },
};
const isTemplate = eq(document.kind, "template");

/** The templates that the agent may use: confirmed, and not replaced. */
export async function listConfirmedTemplates(): Promise<Template[]> {
  return getContextDb()
    .select(columns)
    .from(document)
    .where(and(isTemplate, eq(document.isActive, true)))
    .orderBy(asc(document.title));
}

/** The templates that still wait for the manager's word, oldest first. */
export async function listTemplatesToConfirm(): Promise<Template[]> {
  return getContextDb()
    .select(columns)
    .from(document)
    .where(and(isTemplate, isNull(document.confirmedAt)))
    .orderBy(asc(document.createdAt), asc(document.title));
}

export async function findTemplate(id: string): Promise<Template | undefined> {
  const [template] = await getContextDb()
    .select(columns)
    .from(document)
    .where(and(isTemplate, eq(document.id, id)));
  return template;
}

/** The title of a template with exactly this content, if there is one that isn't replaced. */
export async function findSameTemplate(fingerprint: string): Promise<string | undefined> {
  const same = await getContextDb()
    .select({ title: document.title, isActive: document.isActive, confirmedAt: document.confirmedAt })
    .from(document)
    .where(and(isTemplate, eq(document.understoodFingerprint, fingerprint)));
  return same.find(({ isActive, confirmedAt }) => isActive || !confirmedAt)?.title;
}

type NewTemplate = TemplateDetails &
  Pick<Row, "driveFileId" | "detailsNeeded" | "unsureReason" | "understoodFingerprint">;

/** Adds a template that can't be used until the manager confirms it. */
export async function addTemplateToConfirm(template: NewTemplate): Promise<void> {
  await getContextDb()
    .insert(document)
    .values({ ...template, kind: "template", isActive: false, indexStatus: "not_needed" });
}

/** Saves what a new reading found. Unless it is still confirmed, the manager is asked again. */
export async function saveUnderstanding(
  id: string,
  understanding: Partial<Omit<NewTemplate, "driveFileId">>,
  isStillConfirmed: boolean,
): Promise<void> {
  await getContextDb()
    .update(document)
    .set({ ...understanding, ...(!isStillConfirmed && { confirmedAt: null, isActive: false }) })
    .where(and(isTemplate, eq(document.id, id)));
}

/** Takes a template out of use until its details are confirmed again. */
export async function reopenTemplate(id: string): Promise<void> {
  await saveUnderstanding(id, {}, false);
}

/** Forgets a template that was never confirmed. Its file stays in Drive. */
export async function removeUnconfirmed(id: string): Promise<void> {
  await getContextDb()
    .delete(document)
    .where(and(isTemplate, eq(document.id, id), isNull(document.confirmedAt)));
}

/** Puts templates in use, all or none. One that was already here under the same name becomes the older version. */
export async function confirmTemplates(templates: ConfirmedDetails[]): Promise<void> {
  await getContextDb().transaction(async (tx) => {
    for (const { id, ...details } of templates) {
      const identity = { ...details, kind: "template" as const };
      const [latest] = await tx
        .select({ versionNo: document.versionNo })
        .from(document)
        .where(and(isSameDocument(identity), isNotNull(document.confirmedAt), ne(document.id, id)))
        .orderBy(desc(document.versionNo))
        .limit(1);
      await retireOthers(tx, identity);
      await tx
        .update(document)
        .set({
          ...details,
          ...{ unsureReason: null, confirmedAt: new Date(), isActive: true },
          versionNo: (latest?.versionNo ?? 0) + 1,
        })
        .where(and(isTemplate, eq(document.id, id), isNull(document.confirmedAt)));
    }
  });
}
