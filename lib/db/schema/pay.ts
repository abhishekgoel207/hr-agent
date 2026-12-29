import { sql } from "drizzle-orm";
import { check, date, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, money, notNegative, updatedAt } from "../../postgres/columns";
import { employee } from "./employee";

export const currency = pgEnum("currency", ["INR", "USD"]);
export type Currency = (typeof currency.enumValues)[number];

export const engagedThrough = pgEnum("engaged_through", [
  "independent",
  "parent_company",
]);
export type EngagedThrough = (typeof engagedThrough.enumValues)[number];

/** One pay row per person. It is deleted along with the person. */
const payOwner = () =>
  uuid("employee_id")
    .primaryKey()
    .references(() => employee.id, { onDelete: "cascade" });

export const fullTimeDetail = pgTable(
  "full_time_detail",
  {
    employeeId: payOwner(),
    annualSalary: money("annual_salary").notNull(),
    currency: currency("currency").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [notNegative(table.annualSalary)],
);

export const contractorDetail = pgTable(
  "contractor_detail",
  {
    employeeId: payOwner(),
    hourlyRate: money("hourly_rate").notNull(),
    currency: currency("currency").notNull(),
    engagedThrough: engagedThrough("engaged_through").notNull(),
    parentCompanyName: text("parent_company_name"),
    contractEndDate: date("contract_end_date"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    notNegative(table.hourlyRate),
    check(
      "contractor_detail_parent_company_name_required",
      sql`${table.engagedThrough} <> 'parent_company' or coalesce(${table.parentCompanyName}, '') ~ '\\S'`,
    ),
  ],
);
