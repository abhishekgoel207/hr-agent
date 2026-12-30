import { integer, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { id, moment, notBlank, updatedAt } from "../../postgres/columns";
import { employee } from "./employee";

export const inboundState = pgEnum("inbound_state", ["waiting", "working", "done", "failed"]);

/** One row for each email that reached the HR mailbox. Never its subject or body. */
export const inboundEmail = pgTable(
  "inbound_email",
  {
    id: id(),
    gmailMessageId: text("gmail_message_id").notNull().unique(),
    gmailThreadId: text("gmail_thread_id").notNull(),
    sender: text("sender").notNull(),
    sentAt: moment("sent_at").notNull(),
    receivedAt: moment("received_at").notNull().defaultNow(),
    /** The person it is from. Empty when nobody matches. */
    employeeId: uuid("employee_id").references(() => employee.id, { onDelete: "restrict" }),
    state: inboundState("state").notNull().default("waiting"),
    tries: integer("tries").notNull().default(0),
    startedAt: moment("started_at"),
    /** Why nothing was done with it, such as "unknown sender". */
    outcome: text("outcome"),
    updatedAt: updatedAt(),
  },
  (table) => [notBlank(table.gmailMessageId), notBlank(table.sender)],
);
