ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "business_description" text;--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN IF EXISTS "metadata";
