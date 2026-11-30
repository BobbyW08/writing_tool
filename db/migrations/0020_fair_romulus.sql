CREATE TABLE "story_themes" (
	"id" serial PRIMARY KEY NOT NULL,
	"story_id" integer NOT NULL,
	"theme_id" integer NOT NULL,
	"stance" text DEFAULT 'expresses' NOT NULL,
	CONSTRAINT "story_themes_story_id_theme_id_unique" UNIQUE("story_id","theme_id")
);
--> statement-breakpoint
ALTER TABLE "beats" ADD COLUMN "stage" text;--> statement-breakpoint
CREATE INDEX "story_themes_story_idx" ON "story_themes" USING btree ("story_id");--> statement-breakpoint
CREATE INDEX "story_themes_theme_idx" ON "story_themes" USING btree ("theme_id");