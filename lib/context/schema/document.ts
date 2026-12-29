import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgEnum,
  pgTable,
  text,
} from "drizzle-orm/pg-core";
import { createdAt, id, notBlank, updatedAt } from "../../postgres/columns";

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
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    notBlank(table.title),
    notBlank(table.driveFileId),
    check("document_version_no_from_1", sql`${table.versionNo} >= 1`),
    check(
      "document_employment_type_required_for_template",
      sql`${table.kind} <> 'template' or ${table.employmentType} is not null`,
    ),
  ],
);

export type DocumentKind = (typeof documentKind.enumValues)[number];
export type DocumentCountry = (typeof documentCountry.enumValues)[number];
export type IndexStatus = (typeof indexStatus.enumValues)[number];
