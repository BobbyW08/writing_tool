CREATE TABLE "arc_themes" (
	"id" serial PRIMARY KEY NOT NULL,
	"arc_id" integer NOT NULL,
	"theme_id" integer NOT NULL,
	"stance" text DEFAULT 'expresses' NOT NULL,
	CONSTRAINT "arc_themes_arc_id_theme_id_unique" UNIQUE("arc_id","theme_id")
);
--> statement-breakpoint
CREATE TABLE "arcs" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"aliases" jsonb DEFAULT '[]'::jsonb,
	"summary" text,
	"status" text DEFAULT 'in_development' NOT NULL,
	"gap_prompt" text,
	"review_note" text,
	"tag_ids" jsonb DEFAULT '[]'::jsonb,
	"source_doc_id" text,
	"legacy_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"details" jsonb DEFAULT '[]'::jsonb,
	"body" text,
	"parent_id" integer,
	"image_id" integer,
	"scale" text DEFAULT 'arc' NOT NULL,
	"claim" text,
	"sort_order" integer DEFAULT 0,
	CONSTRAINT "arcs_code_unique" UNIQUE("code"),
	CONSTRAINT "arcs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "event_arcs" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"arc_id" integer NOT NULL,
	"role" text DEFAULT 'setup' NOT NULL,
	CONSTRAINT "event_arcs_event_id_arc_id_unique" UNIQUE("event_id","arc_id")
);
--> statement-breakpoint
CREATE TABLE "event_themes" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"theme_id" integer NOT NULL,
	"polarity" text DEFAULT 'expresses' NOT NULL,
	CONSTRAINT "event_themes_event_id_theme_id_unique" UNIQUE("event_id","theme_id")
);
--> statement-breakpoint
CREATE TABLE "themes" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"aliases" jsonb DEFAULT '[]'::jsonb,
	"summary" text,
	"status" text DEFAULT 'in_development' NOT NULL,
	"gap_prompt" text,
	"review_note" text,
	"tag_ids" jsonb DEFAULT '[]'::jsonb,
	"source_doc_id" text,
	"legacy_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"details" jsonb DEFAULT '[]'::jsonb,
	"body" text,
	"parent_id" integer,
	"image_id" integer,
	"question" text,
	"strand" text DEFAULT 'custom' NOT NULL,
	"inverse_theme_id" integer,
	CONSTRAINT "themes_code_unique" UNIQUE("code"),
	CONSTRAINT "themes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "scope" text;--> statement-breakpoint
CREATE INDEX "arc_themes_arc_idx" ON "arc_themes" USING btree ("arc_id");--> statement-breakpoint
CREATE INDEX "arc_themes_theme_idx" ON "arc_themes" USING btree ("theme_id");--> statement-breakpoint
CREATE INDEX "arcs_code_idx" ON "arcs" USING btree ("code");--> statement-breakpoint
CREATE INDEX "arcs_parent_idx" ON "arcs" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "event_arcs_event_idx" ON "event_arcs" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "event_arcs_arc_idx" ON "event_arcs" USING btree ("arc_id");--> statement-breakpoint
CREATE INDEX "event_themes_event_idx" ON "event_themes" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "event_themes_theme_idx" ON "event_themes" USING btree ("theme_id");--> statement-breakpoint
CREATE INDEX "themes_code_idx" ON "themes" USING btree ("code");