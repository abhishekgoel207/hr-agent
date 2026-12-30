import { jsonb, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, moment, notBlank, updatedAt } from "../../postgres/columns";
import { employee } from "./employee";
import { letter } from "./letter";

export const outboundPurpose = pgEnum("outbound_purpose", [
  "letter",
  /** To the manager. Never to a candidate. */
  "alert",
  /** Written and sent by the agent alone. */
  "automatic_reply",
  /** The manager approved the text, or pressed the button that sends it. */
  "approved_reply",
]);

export const outboundState = pgEnum("outbound_state", [
  "ready",
  "sending",
  "sent",
  /** No clear answer came back, and it isn't in the Sent folder. */
  "unclear",
  "failed",
]);

/**
 * One row for each email the app sends about a person. The row is marked before
 * Gmail is called, and its ID travels inside the email, so that an email can be
 * found again and never goes out twice.
 */
export const outboundEmail = pgTable(
  "outbound_email",
  {
    id: id(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employee.id, { onDelete: "restrict" }),
    letterId: uuid("letter_id").references(() => letter.id, { onDelete: "restrict" }),
    /** The same for the same email, so that a repeated try finds the first one. */
    key: text("key").notNull().unique(),
    purpose: outboundPurpose("purpose").notNull(),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    gmailThreadId: text("gmail_thread_id"),
    /** The email it answers, by the ID that mail programs use. */
    inReplyTo: text("in_reply_to"),
    /** Why it is sent, and which policy sections it uses. */
    contextUsed: jsonb("context_used").$type<{ reason: string; policies: object[] }>(),
    state: outboundState("state").notNull().default("ready"),
    startedAt: moment("started_at"),
    sentAt: moment("sent_at"),
    gmailMessageId: text("gmail_message_id"),
    /** The sent email's own ID, for telling which email a reply answers. */
    messageIdHeader: text("message_id_header"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [notBlank(table.key), notBlank(table.recipient), notBlank(table.subject), notBlank(table.body)],
);
