# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

The canon/non-canon rework decided 2026-12-23 (see the plan doc's Working log) is code-complete on
branch `claude/project-thread-k5qqps`: the `status` enum and `unk` boolean are gone everywhere,
replaced by a single `canon` boolean. `npm run build` passes clean on this branch (checked
2026-12-23). CLAUDE.md hard rule 4 is rewritten and hard rule 13 is retired in place.

Migration `db/migrations/0025_narrow_status_unk_to_canon.sql` is hand-written and committed but has
**not been applied to the live database** — a direct apply attempt was blocked by auto-mode as a
destructive action. It needs Bobby's explicit go-ahead.

## Before starting the next task

1. **Apply migration 0025 to the live Neon database**, with Bobby's explicit go-ahead (auto-mode
   blocks this otherwise). It adds `canon` to 14 tables (backfilled from `status = 'locked'`), drops
   `status` from those 14 tables, and drops `unk` from 16 tables.
2. **Resync the Drizzle snapshot** for both 0024 and 0025 together. Migration 0024 was generated with
   `drizzle-kit generate --custom` and its snapshot is stale bookkeeping; 0025 was hand-written the
   same way. Once 0025 is applied live, run `npx drizzle-kit generate --config=drizzle.app.config.ts`
   interactively once (it will prompt — answer honestly, there's no rename here) to get a correct
   snapshot before trusting `generate` again.
3. **Browser-verify** the reworked UI (don't just trust `tsc`/`build`): the canon checkbox on
   entity/event/arc/theme detail pages and its "Non-canon" badge, the Canon column + bulk "Mark
   canon"/"Clear canon" actions on list/table views, the home page's "needs attention" counts, the
   Gaps recommender, relationship-view/node-card non-canon badges, and the timeline's Stories row.

## Next after this

Once the above is verified: fold arc-role tagging and the already-automatic relative-timing check
into one consolidated continuity pass, replacing the old pure-proposal model with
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
character/location-specific arc view. Do not reintroduce a `status` enum or `unk` boolean anywhere —
`canon` is the only standing field now (hard rule 4).

## Migrations

Done, not yet applied to the live database:
- `db/migrations/0024_narrow_tags_to_unk_and_drop_boards_tables.sql`
- `db/migrations/0025_narrow_status_unk_to_canon.sql`

Both need Bobby's explicit go-ahead to apply (see "Before starting the next task" above).
