-- Item 11 (Phase 14), confirmed by Bobby 2026-12-17: the maps/pins/chronicles routes were already
-- removed in PR #20; this drops the tables themselves. The link index is derived (hard rule 14),
-- so clean up any now-orphaned edges before the tables that produced them disappear, rather than
-- leaving dangling rows for a future rebuild-links.ts run to discover.
DELETE FROM "links" WHERE "from_collection" IN ('maps', 'map-pins', 'chronicles') OR "to_collection" IN ('maps', 'map-pins', 'chronicles');--> statement-breakpoint
DROP TABLE "chronicles" CASCADE;--> statement-breakpoint
DROP TABLE "event_pins" CASCADE;--> statement-breakpoint
DROP TABLE "map_pin_links" CASCADE;--> statement-breakpoint
DROP TABLE "map_pins" CASCADE;--> statement-breakpoint
DROP TABLE "maps" CASCADE;