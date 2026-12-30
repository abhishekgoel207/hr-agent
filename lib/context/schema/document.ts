import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
} from "drizzle-orm/pg-core";
import { createdAt, id, moment, notBlank, updatedAt } from "../../postgres/columns";

export const documentKind = pgEnum("document_kind", ["policy", "template"]);

export const documentCountry = pgEnum("document_country", ["IN", "US", "BOTH"]);

export const documentEmploymentType = pgEnum("document_employment_type", [
  "full_time",
  "contractor",
]);

export const indexStatus = pgEnum("index_status", [
  "not_needed",
  "waiting",
  "ready",
  "failed",
]);

/** A file that HR uploads. */
export const document = pgTable(
  "document",
  {
    id: id(),
    title: text("title").notNull(),
    kind: documentKind("kind").notNull(),
    country: documentCountry("country").notNull(),
    employmentType: documentEmploymentType("employment_type"),
    versionNo: integer("version_no").notNull().default(1),
    isActive: boolean("is_active").notNull().default(true),
    driveFileId: text("drive_file_id").notNull(),
    indexStatus: indexStatus("index_status").notNull(),
    // The rest is only for templates: what the agent understood, never their text.
    letterType: text("letter_type"),
    /** Only when a template is for one state. */
    state: text("state"),
    useWhen: text("use_when"),
    /** Details that the template needs and a person's record doesn't have. */
    detailsNeeded: jsonb("details_needed").$type<string[]>(),
    unsureReason: text("unsure_reason"),
    /** Stands for the exact file that this was understood from. */
    understoodFingerprint: text("understood_fingerprint"),
    confirmedAt: moment("confirmed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    notBlank(table.title),
    notBlank(table.driveFileId),
    check("document_version_no_from_1", sql`${table.versionNo} >= 1`),
    check(
      "document_template_confirmed_before_use",
      sql`${table.kind} <> 'template' or not ${table.isActive} or ${table.confirmedAt} is not null`,
    ),
    check(
      "document_template_understood_before_confirmed",
      sql`${table.confirmedAt} is null or (${table.letterType} is not null and ${table.useWhen} is not null and ${table.understoodFingerprint} is not null)`,
    ),
  ],
);

export type DocumentKind = (typeof documentKind.enumValues)[number];
export type DocumentCountry = (typeof documentCountry.enumValues)[number];
export type IndexStatus = (typeof indexStatus.enumValues)[number];
