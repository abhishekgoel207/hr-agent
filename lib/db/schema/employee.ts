import { sql } from "drizzle-orm";
import { check, date, pgEnum, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, id, notBlank, updatedAt } from "../../postgres/columns";

export const employmentType = pgEnum("employment_type", [
  "full_time",
  "contractor",
]);
export type EmploymentType = (typeof employmentType.enumValues)[number];

export const country = pgEnum("country", ["IN", "US"]);
export type Country = (typeof country.enumValues)[number];

export const employeeStatus = pgEnum("employee_status", [
  "draft",
  "pending_approval",
  "offered",
  "change_requested",
  "accepted",
  "declined",
  "withdrawn",
  "active",
  "notice_period",
  "exited",
]);
export type EmployeeStatus = (typeof employeeStatus.enumValues)[number];

export const employee = pgTable(
  "employee",
  {
    id: id(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").unique(),
    designation: text("designation"),
    employmentType: employmentType("employment_type"),
    country: country("country"),
    stateRegion: text("state_region"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    status: employeeStatus("status").notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    notBlank(table.firstName),
    notBlank(table.lastName),
    // Blank emails would also clash with each other, because emails are unique.
    notBlank(table.email),
    check(
      "employee_email_required_unless_draft",
      sql`${table.status} = 'draft' or ${table.email} is not null`,
    ),
  ],
);
