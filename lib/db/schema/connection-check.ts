import { pgTable, text } from "drizzle-orm/pg-core";
import { moment } from "../../postgres/columns";

/** Emails that Composio told us about, for the /checks page only. Temporary. Never holds a body. */
export const connectionCheck = pgTable("connection_check", {
  gmailMessageId: text("gmail_message_id").primaryKey(),
  gmailThreadId: text("gmail_thread_id").notNull(),
  sender: text("sender").notNull(),
  subject: text("subject").notNull(),
  sentAt: moment("sent_at").notNull(),
  /** When our app was told. */
  receivedAt: moment("received_at").notNull().defaultNow(),
});
