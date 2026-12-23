# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Phase 13 (page redesign) is done. The scope-trim and cleanup pass decided 2026-12-22 is code-complete
on branch `claude/project-thread-k5qqps`: all 8 removal items below are done, including the deeper
"narrow tags to UNK boolean, drop the tags table" rework item 4 turned into (confirmed with Bobby:
"Yes, boolean `unk`, drop tags table"). The migration (`db/migrations/0024_narrow_tags_to_unk_and_drop_boards_tables.sql`)
is hand-written and committed but has **not been applied to the live database** (`drizzle-kit
migrate`/`push` are blocked by auto-mode in this session) — it runs at deploy time via the
`vercel-build` script. `npm run build` passes clean on this branch (checked 2026-12-22).

## Before starting the next task

1. **Apply migration 0024 and verify it on deploy**, then browser-verify every changed page per
   `CLAUDE.md` (don't just `tsc`/`build` clean it) — this pass never got a live/browser check in this
   session, only the compiler-level sweep. Check in particular: any `/[entityType]` list and table view
   (UNK checkbox column, bulk Mark/Clear UNK), `/events` (table-only now, no Board toggle), a story and
   event detail page's UNK badge, and the `/story-builder/[code]` entry page (canvas/review sub-routes
   gone, Interview Mode entry point intact).
2. **Resync the Drizzle snapshot.** Migration 0024 was generated with `drizzle-kit generate --custom`
   (its own first line explains why: the ordinary interactive diff needs a TTY this session doesn't
   have), so `db/migrations/meta/0024_snapshot.json` is just a copy of 0023's and does **not** reflect
   the unk/tags/boards/tables changes. Once 0024 has been applied to the live database, run
   `npx drizzle-kit generate --config=drizzle.app.config.ts` interactively once (it will prompt — answer
   honestly, there's no rename here, just straightforward adds/drops) to get a correct snapshot before
   trusting `generate` again. Until then, treat `0024_snapshot.json` as stale bookkeeping only.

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

Done: `db/migrations/0024_narrow_tags_to_unk_and_drop_boards_tables.sql` (not yet applied to the live
database — see "Before starting the next task" above).
