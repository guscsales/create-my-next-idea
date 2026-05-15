CREATE TABLE "signup_intent" (
	"email" text PRIMARY KEY NOT NULL,
	"organization_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
