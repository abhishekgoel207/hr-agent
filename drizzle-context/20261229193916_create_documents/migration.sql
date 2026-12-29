-- Added by hand. Drizzle uses the vector type but doesn't turn pgvector on.
CREATE EXTENSION IF NOT EXISTS vector;--> statement-breakpoint
CREATE TYPE "document_country" AS ENUM('IN', 'US', 'BOTH');--> statement-breakpoint
CREATE TYPE "document_employment_type" AS ENUM('full_time', 'contractor');--> statement-breakpoint
CREATE TYPE "document_kind" AS ENUM('policy', 'template');--> statement-breakpoint
CREATE TYPE "index_status" AS ENUM('not_needed', 'waiting', 'ready', 'failed');--> statement-breakpoint
CREATE TABLE "document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"title" text NOT NULL,
	"kind" "document_kind" NOT NULL,
	"country" "document_country" NOT NULL,
	"employment_type" "document_employment_type",
	"version_no" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"drive_file_id" text NOT NULL,
	"index_status" "index_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_title_not_blank" CHECK ("title" ~ '\S'),
	CONSTRAINT "document_drive_file_id_not_blank" CHECK ("drive_file_id" ~ '\S'),
	CONSTRAINT "document_version_no_from_1" CHECK ("version_no" >= 1),
	CONSTRAINT "document_employment_type_required_for_template" CHECK ("kind" <> 'template' or "employment_type" is not null)
);
--> statement-breakpoint
CREATE TABLE "document_chunk" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"document_id" uuid NOT NULL,
	"chunk_no" integer NOT NULL,
	"section_title" text,
	"content" text NOT NULL,
	"country" "document_country" NOT NULL,
	"embedding" vector(1536) NOT NULL,
	"embedding_model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_chunk_document_id_chunk_no_unique" UNIQUE("document_id","chunk_no"),
	CONSTRAINT "document_chunk_content_not_blank" CHECK ("content" ~ '\S'),
	CONSTRAINT "document_chunk_embedding_model_not_blank" CHECK ("embedding_model" ~ '\S')
);
--> statement-breakpoint
ALTER TABLE "document_chunk" ADD CONSTRAINT "document_chunk_document_id_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "document"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Added by hand. The database moves updated_at itself, so changes made in Drizzle Studio count too.
CREATE FUNCTION "set_updated_at"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	NEW."updated_at" := clock_timestamp();
	RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "document_set_updated_at" BEFORE UPDATE ON "document" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION "set_updated_at"();
