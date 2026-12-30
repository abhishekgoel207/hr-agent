CREATE TYPE "manager_view" AS ENUM('not_asked', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "memory_kind" AS ENUM('standing_instruction', 'common_question', 'common_addition', 'manager_edit', 'reminder_timing');--> statement-breakpoint
CREATE TABLE "memory" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"kind" "memory_kind" NOT NULL,
	"country" "document_country" NOT NULL,
	"employment_type" "document_employment_type",
	"pattern" text NOT NULL,
	"suggested_action" text NOT NULL,
	"times_seen" integer DEFAULT 1 NOT NULL,
	"times_applied" integer DEFAULT 0 NOT NULL,
	"manager_view" "manager_view" DEFAULT 'not_asked'::"manager_view" NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memory_pattern_not_blank" CHECK ("pattern" ~ '\S'),
	CONSTRAINT "memory_suggested_action_not_blank" CHECK ("suggested_action" ~ '\S'),
	CONSTRAINT "memory_times_seen_from_1" CHECK ("times_seen" >= 1),
	CONSTRAINT "memory_times_applied_not_negative" CHECK ("times_applied" >= 0)
);
--> statement-breakpoint
-- Added by hand. The database moves updated_at itself.
CREATE TRIGGER "memory_set_updated_at" BEFORE UPDATE ON "memory" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();
