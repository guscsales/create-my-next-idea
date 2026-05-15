CREATE TABLE "content_category" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "content_category_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"value" text NOT NULL,
	"organization_id" text NOT NULL,
	CONSTRAINT "content_category_slug_organization_id_unique" UNIQUE("slug","organization_id")
);
--> statement-breakpoint
ALTER TABLE "content" ADD COLUMN "category_id" integer;--> statement-breakpoint
ALTER TABLE "content_category" ADD CONSTRAINT "content_category_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content" ADD CONSTRAINT "content_category_id_content_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."content_category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content" DROP COLUMN "category";