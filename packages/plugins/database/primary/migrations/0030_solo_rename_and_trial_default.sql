UPDATE "organization" SET "plan" = 'solo' WHERE "plan" = 'standard';--> statement-breakpoint
UPDATE "organization" SET "plan_status" = 'active' WHERE "plan_status" = 'trialing';--> statement-breakpoint
ALTER TABLE "organization" ALTER COLUMN "plan" SET DEFAULT 'trial';--> statement-breakpoint
ALTER TABLE "organization" ALTER COLUMN "plan_status" SET DEFAULT 'active';