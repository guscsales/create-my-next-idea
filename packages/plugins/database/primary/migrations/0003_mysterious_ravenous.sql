CREATE TABLE "metadata" (
	"key" text NOT NULL,
	"relation_id" text NOT NULL,
	"relation_type" text NOT NULL,
	"value" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "metadata_key_relation_id_pk" PRIMARY KEY("key","relation_id")
);
