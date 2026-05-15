ALTER TABLE "organization" DROP CONSTRAINT "organization_stripe_customer_id_unique";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "plan";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "plan_status";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "trial_ends_at";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "current_period_start";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "current_period_end";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "stripe_customer_id";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "stripe_subscription_id";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "cancel_at_period_end";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "cancel_at";--> statement-breakpoint
ALTER TABLE "organization" DROP COLUMN "billing_currency";