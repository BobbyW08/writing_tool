-- Phase 14 item 4/5 (2026-12-22, confirmed with Bobby): the general free-form tags table is
-- replaced by a single `unk` boolean on every shared-column table -- UNK was the only tag ever
-- checked or shown, and "AI suggested" was only ever applied alongside it, never checked on its
-- own (hard rule 13). Also drops the `boards`/`tables` schema (step W5/W6), confirmed dead: no
-- `tldraw` or `@tanstack/react-table` dependency exists in the repo, and their only real consumer
-- (the Story Builder canvas's per-story `story_canvas` board) was removed in this same pass.
--
-- Note for a future `drizzle-kit generate`: this migration was hand-written and applied with
-- `drizzle-kit generate --custom`, so 0024_snapshot.json still reflects the pre-migration shape
-- (tag_ids/tags/boards/tables, no unk columns). Regenerate the snapshot once against the live,
-- migrated database before relying on `drizzle-kit generate` again, or it will propose this same
-- change a second time.

-- 1. Add the unk column, defaulting to false, on every shared-column table.
ALTER TABLE "characters" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cultures" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "factions" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "races" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "languages" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lore" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "eras" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "beats" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "arcs" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "themes" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "compilations" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "writing" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "relationships" ADD COLUMN "unk" boolean DEFAULT false NOT NULL;--> statement-breakpoint

-- 2. Backfill: true wherever the old tag_ids array contained the UNK tag's id. A table with no
-- tag_ids column yet (never had one), or a database with no tags/UNK row at all, leaves unk false.
UPDATE "characters" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "locations" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "cultures" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "factions" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "races" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "languages" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "lore" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "events" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "eras" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "stories" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "beats" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "arcs" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "themes" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "compilations" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "writing" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint
UPDATE "relationships" SET "unk" = true WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE("tag_ids", '[]'::jsonb)) AS t(v) WHERE t.v::int = (SELECT "id" FROM "tags" WHERE "name" = 'UNK' LIMIT 1));--> statement-breakpoint

-- 3. Drop the now-superseded tag_ids columns.
ALTER TABLE "characters" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "locations" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "cultures" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "factions" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "races" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "languages" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "lore" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "eras" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "stories" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "beats" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "arcs" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "themes" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "compilations" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "writing" DROP COLUMN "tag_ids";--> statement-breakpoint
ALTER TABLE "relationships" DROP COLUMN "tag_ids";--> statement-breakpoint

-- 4. The link index is derived (hard rule 14): clean up any edges the boards/tables rows produced
-- before the tables that produced them disappear, same precedent as 0023_secret_odin.sql.
DELETE FROM "links" WHERE "from_collection" IN ('boards', 'tables') OR "to_collection" IN ('boards', 'tables');--> statement-breakpoint

-- 5. Drop the dead boards/tables schema (step W5/W6) and the now-empty tags table.
DROP TABLE "boards" CASCADE;--> statement-breakpoint
DROP TABLE "tables" CASCADE;--> statement-breakpoint
DROP TABLE "tags" CASCADE;
