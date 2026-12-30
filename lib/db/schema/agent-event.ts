import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  jsonb,
  pgEnum,
  pgTable,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, id, moment, notBlank } from "../../postgres/columns";
import { employee } from "./employee";
import { letter } from "./letter";
import { manager } from "./manager";

export const agentEventKind = pgEnum("agent_event_kind", [
  "started",
  "letter_drafted",
  "letter_sent",
  "candidate_reply",
  "decision",
  "reminder",
  "status_change",
  "email_sent",
  "problem",
]);

export const actionType = pgEnum("action_type", [
  "approve_letter",
  "approve_change",
  "deadline_choice",
  "approve_withdrawal",
  "approve_memory",
  "fix_problem",
  "late_acceptance",
  "answer_question",
]);

export const actionResult = pgEnum("action_result", [
  "approved",
  "changes_requested",
  "declined",
  "more_time",
  "withdraw",
  "done",
  /** A newer request took its place. */
  "replaced",
]);

/** Important points in the agent's work. */
export const agentEvent = pgTable(
  "agent_event",
  {
    id: id(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employee.id, { onDelete: "restrict" }),
    letterId: uuid("letter_id").references(() => letter.id, {
      onDelete: "restrict",
    }),
    occurredAt: moment("occurred_at").notNull().defaultNow(),
    kind: agentEventKind("kind").notNull(),
    summary: text("summary").notNull(),
    decision: text("decision"),
    reason: text("reason"),
    contextUsed: jsonb("context_used"),
    actionNeeded: boolean("action_needed").notNull().default(false),
    actionType: actionType("action_type"),
    /** What the card shows, and what its buttons need. */
    actionDetails: jsonb("action_details"),
    /** Set while a button is being handled, so that a second press can't start again. */
    actionClaimedAt: moment("action_claimed_at"),
    actionResult: actionResult("action_result"),
    actionComment: text("action_comment"),
    actionByManagerId: uuid("action_by_manager_id").references(
      () => manager.id,
      { onDelete: "restrict" },
    ),
    actionAt: moment("action_at"),
    messageRef: text("message_ref").unique(),
    traceId: text("trace_id"),
    createdAt: createdAt(),
  },
  (table) => [
    notBlank(table.summary),
    check(
      "agent_event_action_type_required",
      sql`not ${table.actionNeeded} or ${table.actionType} is not null`,
    ),
  ],
);
