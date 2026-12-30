CREATE TYPE "inbound_state" AS ENUM('waiting', 'working', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "outbound_purpose" AS ENUM('letter', 'alert', 'automatic_reply', 'approved_reply');--> statement-breakpoint
CREATE TYPE "outbound_state" AS ENUM('ready', 'sending', 'sent', 'unclear', 'failed');--> statement-breakpoint
ALTER TYPE "action_result" ADD VALUE 'replaced';--> statement-breakpoint
ALTER TYPE "action_type" ADD VALUE 'late_acceptance';--> statement-breakpoint
ALTER TYPE "action_type" ADD VALUE 'answer_question';--> statement-breakpoint
ALTER TYPE "agent_event_kind" ADD VALUE 'email_sent' BEFORE 'problem';--> statement-breakpoint
CREATE TABLE "inbound_email" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"gmail_message_id" text NOT NULL UNIQUE,
	"gmail_thread_id" text NOT NULL,
	"sender" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"employee_id" uuid,
	"state" "inbound_state" DEFAULT 'waiting'::"inbound_state" NOT NULL,
	"tries" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone,
	"outcome" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbound_email_gmail_message_id_not_blank" CHECK ("gmail_message_id" ~ '\S'),
	CONSTRAINT "inbound_email_sender_not_blank" CHECK ("sender" ~ '\S')
);
--> statement-breakpoint
CREATE TABLE "outbound_email" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"employee_id" uuid NOT NULL,
	"letter_id" uuid,
	"key" text NOT NULL UNIQUE,
	"purpose" "outbound_purpose" NOT NULL,
	"recipient" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"gmail_thread_id" text,
	"in_reply_to" text,
	"context_used" jsonb,
	"state" "outbound_state" DEFAULT 'ready'::"outbound_state" NOT NULL,
	"started_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"gmail_message_id" text,
	"message_id_header" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outbound_email_key_not_blank" CHECK ("key" ~ '\S'),
	CONSTRAINT "outbound_email_recipient_not_blank" CHECK ("recipient" ~ '\S'),
	CONSTRAINT "outbound_email_subject_not_blank" CHECK ("subject" ~ '\S'),
	CONSTRAINT "outbound_email_body_not_blank" CHECK ("body" ~ '\S')
);
--> statement-breakpoint
DROP TABLE "connection_check";--> statement-breakpoint
ALTER TABLE "agent_event" ADD COLUMN "action_details" jsonb;--> statement-breakpoint
ALTER TABLE "agent_event" ADD COLUMN "action_claimed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "letter" ADD COLUMN "drive_pdf_file_id" text;--> statement-breakpoint
ALTER TABLE "letter" ADD COLUMN "pdf_fingerprint" text;--> statement-breakpoint
ALTER TABLE "letter" ADD COLUMN "candidate_email" jsonb;--> statement-breakpoint
ALTER TABLE "letter" ADD COLUMN "proposed_changes" jsonb;--> statement-breakpoint
ALTER TABLE "letter" ADD COLUMN "gmail_message_id" text;--> statement-breakpoint
ALTER TABLE "letter" ADD COLUMN "gmail_thread_id" text;--> statement-breakpoint
ALTER TABLE "inbound_email" ADD CONSTRAINT "inbound_email_employee_id_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "outbound_email" ADD CONSTRAINT "outbound_email_employee_id_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "outbound_email" ADD CONSTRAINT "outbound_email_letter_id_letter_id_fkey" FOREIGN KEY ("letter_id") REFERENCES "letter"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE TRIGGER "inbound_email_set_updated_at" BEFORE UPDATE ON "inbound_email" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "outbound_email_set_updated_at" BEFORE UPDATE ON "outbound_email" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();
