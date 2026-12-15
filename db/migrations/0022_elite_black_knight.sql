CREATE TABLE "item_ideas" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"note" text,
	"character_id" integer,
	"location_id" integer,
	"story_id" integer,
	"state" text DEFAULT 'idea' NOT NULL,
	"promoted_to_lore_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "item_ideas_story_idx" ON "item_ideas" USING btree ("story_id");