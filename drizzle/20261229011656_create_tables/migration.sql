CREATE TYPE "action_result" AS ENUM('approved', 'changes_requested', 'declined', 'more_time', 'withdraw', 'done');--> statement-breakpoint
CREATE TYPE "action_type" AS ENUM('approve_letter', 'approve_change', 'deadline_choice', 'approve_withdrawal', 'approve_memory', 'fix_problem');--> statement-breakpoint
CREATE TYPE "agent_event_kind" AS ENUM('started', 'letter_drafted', 'letter_sent', 'candidate_reply', 'decision', 'reminder', 'status_change', 'problem');--> statement-breakpoint
CREATE TYPE "country" AS ENUM('IN', 'US');--> statement-breakpoint
CREATE TYPE "employee_status" AS ENUM('draft', 'pending_approval', 'offered', 'change_requested', 'accepted', 'declined', 'withdrawn', 'active', 'notice_period', 'exited');--> statement-breakpoint
CREATE TYPE "employment_type" AS ENUM('full_time', 'contractor');--> statement-breakpoint
CREATE TYPE "approval_basis" AS ENUM('manager', 'existing_policy');--> statement-breakpoint
CREATE TYPE "letter_status" AS ENUM('draft', 'waiting_approval', 'approved', 'sent', 'replaced', 'accepted');--> statement-breakpoint
CREATE TYPE "currency" AS ENUM('INR', 'USD');--> statement-breakpoint
CREATE TYPE "engaged_through" AS ENUM('independent', 'parent_company');--> statement-breakpoint
CREATE TABLE "agent_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"employee_id" uuid NOT NULL,
	"letter_id" uuid,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" "agent_event_kind" NOT NULL,
	"summary" text NOT NULL,
	"decision" text,
	"reason" text,
	"context_used" jsonb,
	"action_needed" boolean DEFAULT false NOT NULL,
	"action_type" "action_type",
	"action_result" "action_result",
	"action_comment" text,
	"action_by_manager_id" uuid,
	"action_at" timestamp with time zone,
	"message_ref" text UNIQUE,
	"trace_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_event_summary_not_blank" CHECK ("summary" ~ '\S'),
	CONSTRAINT "agent_event_action_type_required" CHECK (not "action_needed" or "action_type" is not null)
);
--> statement-breakpoint
CREATE TABLE "employee" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text UNIQUE,
	"designation" text,
	"employment_type" "employment_type",
	"country" "country",
	"state_region" text,
	"start_date" date,
	"end_date" date,
	"status" "employee_status" DEFAULT 'draft'::"employee_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "employee_first_name_not_blank" CHECK ("first_name" ~ '\S'),
	CONSTRAINT "employee_last_name_not_blank" CHECK ("last_name" ~ '\S'),
	CONSTRAINT "employee_email_not_blank" CHECK ("email" ~ '\S'),
	CONSTRAINT "employee_email_required_unless_draft" CHECK ("status" = 'draft' or "email" is not null)
);
--> statement-breakpoint
CREATE TABLE "letter" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"employee_id" uuid NOT NULL,
	"version_no" integer NOT NULL,
	"status" "letter_status" DEFAULT 'draft'::"letter_status" NOT NULL,
	"terms" jsonb NOT NULL,
	"template_used" jsonb NOT NULL,
	"change_summary" text,
	"drive_draft_file_id" text NOT NULL,
	"drive_final_file_id" text,
	"approval_basis" "approval_basis",
	"approved_by_manager_id" uuid,
	"approved_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "letter_employee_id_version_no_unique" UNIQUE("employee_id","version_no"),
	CONSTRAINT "letter_drive_draft_file_id_not_blank" CHECK ("drive_draft_file_id" ~ '\S'),
	CONSTRAINT "letter_approved_by_manager_id_required" CHECK ("approval_basis" is distinct from 'manager' or "approved_by_manager_id" is not null)
);
--> statement-breakpoint
CREATE TABLE "manager" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"full_name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"password_hash" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manager_full_name_not_blank" CHECK ("full_name" ~ '\S'),
	CONSTRAINT "manager_email_not_blank" CHECK ("email" ~ '\S'),
	CONSTRAINT "manager_password_hash_not_blank" CHECK ("password_hash" ~ '\S')
);
--> statement-breakpoint
CREATE TABLE "contractor_detail" (
	"employee_id" uuid PRIMARY KEY,
	"hourly_rate" numeric(14,2) NOT NULL,
	"currency" "currency" NOT NULL,
	"engaged_through" "engaged_through" NOT NULL,
	"parent_company_name" text,
	"contract_end_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contractor_detail_hourly_rate_not_negative" CHECK ("hourly_rate" >= 0),
	CONSTRAINT "contractor_detail_parent_company_name_required" CHECK ("engaged_through" <> 'parent_company' or coalesce("parent_company_name", '') ~ '\S')
);
--> statement-breakpoint
CREATE TABLE "full_time_detail" (
	"employee_id" uuid PRIMARY KEY,
	"annual_salary" numeric(14,2) NOT NULL,
	"currency" "currency" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "full_time_detail_annual_salary_not_negative" CHECK ("annual_salary" >= 0)
);
--> statement-breakpoint
ALTER TABLE "agent_event" ADD CONSTRAINT "agent_event_employee_id_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "agent_event" ADD CONSTRAINT "agent_event_letter_id_letter_id_fkey" FOREIGN KEY ("letter_id") REFERENCES "letter"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "agent_event" ADD CONSTRAINT "agent_event_action_by_manager_id_manager_id_fkey" FOREIGN KEY ("action_by_manager_id") REFERENCES "manager"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "letter" ADD CONSTRAINT "letter_employee_id_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "letter" ADD CONSTRAINT "letter_approved_by_manager_id_manager_id_fkey" FOREIGN KEY ("approved_by_manager_id") REFERENCES "manager"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "contractor_detail" ADD CONSTRAINT "contractor_detail_employee_id_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "full_time_detail" ADD CONSTRAINT "full_time_detail_employee_id_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Written by hand from here on, because Drizzle can't generate triggers.
-- The database moves updated_at itself, so changes made in Drizzle Studio count too.
-- clock_timestamp() is the moment of the change. now() would be when the transaction began.
CREATE FUNCTION "set_updated_at"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	NEW."updated_at" := clock_timestamp();
	RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "contractor_detail_set_updated_at" BEFORE UPDATE ON "contractor_detail" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "employee_set_updated_at" BEFORE UPDATE ON "employee" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "full_time_detail_set_updated_at" BEFORE UPDATE ON "full_time_detail" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "letter_set_updated_at" BEFORE UPDATE ON "letter" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "manager_set_updated_at" BEFORE UPDATE ON "manager" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();
