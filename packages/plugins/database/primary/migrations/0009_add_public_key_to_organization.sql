ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "api_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "organization_api_key_unique" ON "organization" USING btree ("api_key");--> statement-breakpoint
