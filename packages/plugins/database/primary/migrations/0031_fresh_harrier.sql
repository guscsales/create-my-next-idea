ALTER TABLE "organization" ALTER COLUMN "plan" SET DEFAULT 'trial';--> statement-breakpoint
ALTER TABLE "organization" ALTER COLUMN "plan_status" SET DEFAULT 'active';--> statement-breakpoint
ALTER TABLE "organization" ADD COLUMN "current_period_start" timestamp with time zone;