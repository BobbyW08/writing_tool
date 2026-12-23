-- Phase 14 (2026-12-23, confirmed with Bobby): the four-value `status` enum (locked/in_development/
-- needs_name/placeholder) and the `unk` boolean are both replaced by a single `canon` boolean on
-- every shared-column table. Canon is binary, nothing in between (hard rule 4, rewritten). A new or
-- guessed record simply starts non-canon (the column default); only the user flips it to canon.
--
-- Note for a future `drizzle-kit generate`: hand-written and applied with `drizzle-kit generate
-- --custom`, same as 0024, for the same reason (no TTY for the interactive column-rename prompt in
-- this session). Regenerate the snapshot once against the live, migrated database before relying on
-- `drizzle-kit generate` again, or it will propose this same change a second time.

-- 1. Add the canon column, defaulting to false, on every table that had `status`.
ALTER TABLE "characters" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cultures" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "factions" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "races" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "languages" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lore" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "eras" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "beats" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "arcs" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "themes" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "compilations" ADD COLUMN "canon" boolean DEFAULT false NOT NULL;--> statement-breakpoint

-- 2. Backfill: canon = true wherever status was 'locked'. Everything else (in_development,
-- needs_name, placeholder) becomes non-canon, matching the old "need attention" definition.
UPDATE "characters" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "locations" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "cultures" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "factions" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "races" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "languages" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "lore" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "events" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "eras" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "stories" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "beats" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "arcs" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "themes" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint
UPDATE "compilations" SET "canon" = true WHERE "status" = 'locked';--> statement-breakpoint

-- 3. Drop the now-superseded status columns.
ALTER TABLE "characters" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "locations" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "cultures" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "factions" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "races" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "languages" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "lore" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "eras" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "stories" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "beats" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "arcs" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "themes" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "compilations" DROP COLUMN "status";--> statement-breakpoint

-- 4. Drop the now-superseded unk columns, on those 14 tables plus writing and relationships (which
-- never had a status column -- they already had their own canon_state / no-status shape).
ALTER TABLE "characters" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "locations" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "cultures" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "factions" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "races" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "languages" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "lore" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "eras" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "stories" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "beats" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "arcs" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "themes" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "compilations" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "writing" DROP COLUMN "unk";--> statement-breakpoint
ALTER TABLE "relationships" DROP COLUMN "unk";
