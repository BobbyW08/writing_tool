# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Before starting

Confirm the Stage 7/8 branch (`claude/phase-13-stage-8-editor-options`) actually merged. The plan
doc's Phase 13 section says both stages are fully closed as of 2026-12-15, but this file previously
said the PR hadn't been opened yet. If it's still unmerged, merge that first (Bobby's go-ahead,
per the hard rule) before starting the work below.

## Where things stand

Phase 13 (page redesign) is done. This is a scope-trim and cleanup pass, decided 2026-12-22, ahead
of a frontend design-system pass (see "Next after this").

## Do this next

Cut the following. Browser-verify each removal per `CLAUDE.md` (don't just `tsc`/`build` clean it).

1. **Story Builder canvas and its review page.** Delete `components/story-builder-canvas.tsx`,
   `story-builder-beat-node.tsx`, `story-builder-entry-node.tsx`, and the routes
   `app/(app)/story-builder/[code]/canvas/page.tsx` and `.../review/page.tsx`. Story Builder's entry
   point (`[code]/page.tsx`, the Interview Mode overlay) stays; only the canvas/review sub-routes go.
2. **`lib/continuity/priority.ts` and the `conflictPriority` wiring.** No more Locked-vs-Draft sort;
   every conflict surfaces the same way. Find and remove the query-layer call site.
3. **The standalone "Suggest roles" trigger in `components/arc-role-sidebar.tsx`** and its
   `generateArcRoleProposalsAction` call. Keep `lib/ai/arc-roles.ts`'s underlying logic — it's folding
   into the continuity check pass, not disappearing (see "Next after this").
4. **Narrow tags to a UNK-only boolean.** `isUnk()` in `lib/world/queries.ts` should read a dedicated
   boolean column instead of a tag-table lookup. Remove the general free-form tag editor currently
   inline in `editable-field.tsx`/`record-view-dispatch.tsx`, leaving just the UNK toggle. The `tags`
   table itself can go once nothing else reads it — check `collection-table-view.tsx` and
   `collection-board-view.tsx` for other tag usages before dropping the table (note: both of those
   components are themselves being cut in item 6 below, so this will likely resolve together).
5. **Drop `boards` and `tables` from `db/schema.ts`.** Dead schema: no `tldraw`/`@tanstack/react-table`
   anywhere in the repo, no board/whiteboard route exists, and `board-graph-view.tsx` (referenced in
   the 2026-11-28 working log) no longer exists. Remove the enumeration of these two tables from
   `lib/world/queries.ts`, `actions.ts`, `move.ts`, and `lib/graph/sync.ts`.
6. **Drop the per-collection Board view entirely.** It's wired up only for `/events`
   (`CollectionViewSwitch` in `app/(app)/events/page.tsx`) — nowhere else ever got it. Replace with
   plain `CollectionTableView`, matching every other collection, and delete
   `components/collection-board-view.tsx` and `collection-view-switch.tsx` once nothing imports them.
7. **Delete `app/api/graph/orphans/route.ts`.** The "Link health" view from the original Frontend
   Views spec was never built on top of it and nothing calls it. Decided not to build the page either
   — just remove the dead route.
8. **Remove `items` from `WORLD_COLLECTIONS`** in `app/(app)/[entityType]/page.tsx`. The `items` table
   was dropped in Phase 13 Stage 5; this map still lists it as a live route, which is a 404/error
   waiting to happen if anything still links there. Grep for any remaining `/items` links first.

## Also fix (documentation only, no code change)

The plan doc's "Available vs. custom" table marks multi-lane convergence (`i-storyline-js`) as "Not
started." It's actually built and live on `/timeline` (`components/convergence-view.tsx`,
`lib/convergence/`). Correct that row.

## Next after this

Once the cleanup above is merged and verified: fold arc-role tagging (item 3) and the already-automatic
relative-timing check into one consolidated continuity pass, replacing the old pure-proposal model with
auto-apply-on-no-conflict / flag-and-suggest-on-conflict. Then a scoped frontend design-system pass
(tokens, typography, consistency across pages) — not a rebuild, not a revival of Phase 9's Cartographer
look. Confirm scope with Bobby before starting either.

## Do not

Do not touch anything from Phase 0-13 beyond what's listed above — all finished and reconciled. Do not
restart Phase 9's Cartographer visual direction. Do not call `lib/ai/` or any LLM from Phase 12's
prediction feature (hard rule 1). Do not touch the `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` Vercel env
vars. Do not push to `master` or merge any PR without Bobby's explicit go in that session. Do not
delete `generateBeatCardsAction`/`lib/ai/beats.ts` or `lib/ai/relative-timing.ts`'s
`detectRelativeTimingLinks` — both are still called directly. Do not reach for `react-resizable-panels`
from npm — same-name, unrelated package; copy the hand-rolled drag pattern in `mini-wiki-sidebar.tsx`
instead. Do not revive a standalone `items` table or an `itemType` picker. Do not build a
character/location-specific arc view.

## Migrations

One needed: add the UNK boolean column (item 4). Propose the exact column name/shape to Bobby before
generating it, per the pattern already used for `foundedYear` and `imageId`.
