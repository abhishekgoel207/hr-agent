ALTER TABLE "document" DROP CONSTRAINT "document_employment_type_required_for_template";--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "letter_type" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "state" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "use_when" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "details_needed" jsonb;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "unsure_reason" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "understood_fingerprint" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "confirmed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_template_confirmed_before_use" CHECK ("kind" <> 'template' or not "is_active" or "confirmed_at" is not null);--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_template_understood_before_confirmed" CHECK ("confirmed_at" is null or ("letter_type" is not null and "use_when" is not null and "understood_fingerprint" is not null));