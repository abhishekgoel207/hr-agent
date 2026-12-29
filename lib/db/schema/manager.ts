import { boolean, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, id, notBlank, updatedAt } from "../../postgres/columns";

export const manager = pgTable(
  "manager",
  {
    id: id(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    notBlank(table.fullName),
    notBlank(table.email),
    notBlank(table.passwordHash),
  ],
);
