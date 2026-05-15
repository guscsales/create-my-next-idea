ALTER TABLE "content" ADD COLUMN IF NOT EXISTS "scheduled_publish_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "content" ADD COLUMN IF NOT EXISTS "trigger_run_id" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_contents_scheduled" ON "content" ("scheduled_publish_at") WHERE status = 'scheduled';