import { sql } from "drizzle-orm";
import { check, integer, pgEnum, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, id, moment, notBlank, notNegative, updatedAt } from "../../postgres/columns";
import { documentCountry, documentEmploymentType } from "./document";

export const memoryKind = pgEnum("memory_kind", [
  "standing_instruction",
  "common_question",
  "common_addition",
  "manager_edit",
  "reminder_timing",
]);

export const managerView = pgEnum("manager_view", ["not_asked", "approved", "rejected"]);

/** What the agent remembers about how things are done. It is never about one person. */
export const memory = pgTable(
  "memory",
  {
    id: id(),
    kind: memoryKind("kind").notNull(),
    country: documentCountry("country").notNull(),
    /** Empty means that it is for both. */
    employmentType: documentEmploymentType("employment_type"),
    /** When it applies. */
    pattern: text("pattern").notNull(),
    suggestedAction: text("suggested_action").notNull(),
    timesSeen: integer("times_seen").notNull().default(1),
    timesApplied: integer("times_applied").notNull().default(0),
    managerView: managerView("manager_view").notNull().default("not_asked"),
    lastSeenAt: moment("last_seen_at").notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    notBlank(table.pattern),
    notBlank(table.suggestedAction),
    check("memory_times_seen_from_1", sql`${table.timesSeen} >= 1`),
    notNegative(table.timesApplied),
  ],
);
