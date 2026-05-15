UPDATE "organization" SET "plan" = 'standard' WHERE "plan" = 'trial';--> statement-breakpoint
ALTER TABLE "organization" ALTER COLUMN "plan" SET DEFAULT 'standard';