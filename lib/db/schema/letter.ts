import { sql } from "drizzle-orm";
import {
  check,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, id, moment, notBlank, updatedAt } from "../../postgres/columns";
import { employee } from "./employee";
import { manager } from "./manager";

export const letterStatus = pgEnum("letter_status", [
  "draft",
  "waiting_approval",
  "approved",
  "sent",
  "replaced",
  "accepted",
]);

export type LetterStatus = (typeof letterStatus.enumValues)[number];

export const approvalBasis = pgEnum("approval_basis", [
  "manager",
  "existing_policy",
]);

/** One row per version of a joining letter. */
export const letter = pgTable(
  "letter",
  {
    id: id(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employee.id, { onDelete: "restrict" }),
    versionNo: integer("version_no").notNull(),
    status: letterStatus("status").notNull().default("draft"),
    terms: jsonb("terms").notNull(),
    templateUsed: jsonb("template_used").notNull(),
    changeSummary: text("change_summary"),
    driveDraftFileId: text("drive_draft_file_id").notNull(),
    driveFinalFileId: text("drive_final_file_id"),
    approvalBasis: approvalBasis("approval_basis"),
    approvedByManagerId: uuid("approved_by_manager_id").references(
      () => manager.id,
      { onDelete: "restrict" },
    ),
    approvedAt: moment("approved_at"),
    sentAt: moment("sent_at"),
    acceptedAt: moment("accepted_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique("letter_employee_id_version_no_unique").on(
      table.employeeId,
      table.versionNo,
    ),
    notBlank(table.driveDraftFileId),
    check(
      "letter_approved_by_manager_id_required",
      sql`${table.approvalBasis} is distinct from 'manager' or ${table.approvedByManagerId} is not null`,
    ),
  ],
);
