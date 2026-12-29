import { getColumnTable, getTableName, sql } from "drizzle-orm";
import {
  check,
  numeric,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/** A uuid made by the database. */
export const id = () => uuid("id").primaryKey().defaultRandom();

/** A moment in time, stored as timestamptz. */
export const moment = (name: string) => timestamp(name, { withTimezone: true });

export const createdAt = () => moment("created_at").notNull().defaultNow();

/**
 * The database changes this itself whenever the row changes, through the
 * set_updated_at trigger in the first migration. A new table needs its own trigger.
 */
export const updatedAt = () => moment("updated_at").notNull().defaultNow();

/** Exact money. Reads back as text, such as "3200000.00", so no cents are lost. */
export const money = (name: string) =>
  numeric(name, { precision: 14, scale: 2 });

export const notNegative = (column: AnyPgColumn) =>
  check(ruleName(column, "not_negative"), sql`${column} >= 0`);

/** Refuses blank text. An empty (null) value still passes, so pair it with notNull(). */
export const notBlank = (column: AnyPgColumn) =>
  check(ruleName(column, "not_blank"), sql`${column} ~ '\\S'`);

function ruleName(column: AnyPgColumn, rule: string): string {
  return `${getTableName(getColumnTable(column))}_${column.name}_${rule}`;
}
