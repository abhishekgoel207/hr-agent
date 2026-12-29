CREATE TABLE "connection_check" (
	"gmail_message_id" text PRIMARY KEY,
	"gmail_thread_id" text NOT NULL,
	"sender" text NOT NULL,
	"subject" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
