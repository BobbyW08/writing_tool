# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Phase 13 (the page redesign) is Bobby's current top priority. Full spec, page-by-page design, and
global rules are in `traveler-wiki-build-plan.md`'s Phase 13 section — that is the only copy now
(the original design doc and wireframes were deleted 2026-12-14; see that date's error log entry).

Stages 1-4 and 6 are merged to `master` via PR #10, `npm run build` clean and browser-verified with
Playwright against real data:
- Stage 2: Writing-screen mini-wiki sidebar.
- Stage 3: Story Builder Interview Mode overlay, fully replacing the old `StoryAiPanel`.
- Stage 4: story bands on the Master Timeline, Stories list page rebuilt as a table-of-contents view.
- Stage 6: Home's writing-stats panel.

Stage 5 (Items → Lore, Ideas pinboard) is done this session on branch
`claude/phase-13-stage-5-items-to-lore`, `npm run build` clean, browser-verified live with
Playwright. **Not yet merged — that's Bobby's call.** Summary (full detail in the 2026-12-14 working
log entry "merged PR #10, built Stage 5"):
- `items` table dropped entirely (it had 0 rows in the live database at migration time — confirmed
  directly before dropping it, so no data migration script ended up being needed).
- New `item_ideas` table for the Ideas pinboard (`/ideas`): no code, not in the link index.
  `lib/ideas/queries.ts`, `lib/ideas/actions.ts`, `components/ideas-board.tsx`,
  `app/(app)/ideas/page.tsx`. "Promote to Lore" creates a real `lore` row, `category = 'item'`,
  through the normal `createEntityAction` path.
- `'item'` is now a normal selectable `lore` category (`lib/sheets/templates.ts`'s
  `LORE_ARCHETYPES`), mirroring `'motif'`. The old items sheet's archetype-specific questions
  (armor/weapon notes) were not preserved anywhere — flag to Bobby if that's missed later.
- Every `items` reference removed across the codebase (collection maps, nav, Story Builder,
  the legacy `copy-from-payload.ts` importer neutered not deleted).
- `CLAUDE.md`'s ID-codes table and `lib/codes.ts` updated: the `I` prefix is retired (no new I-codes)
  but old ones still resolve forever via `code_history` (hard rule 6) — `CODE_PREFIX_CHARS` still
  includes `I`, left alone on purpose.

## Do this next

1. Get Bobby's go to merge the Stage 5 branch, same as PR #10.
2. Continue with Stage 7 (Arc page generalized to any entity; Themes page) — no schema change
   needed (`arcs`/`themes` tables already exist from step AR). Confirm the exact breakdown with
   Bobby before starting, same as every other stage this phase.
3. Stage 8 (Manuscript removal) is already confirmed moot — no such route exists — though the
   Writing screen's "editor options" line (font size, spellcheck, font choice incl. DM Sans) still
   needs checking before that page is considered closed out.
4. Separately, flag to Bobby (not fix as part of Phase 13): the continuity check still fails live
   with "model: claude-sonnet-4-5 was not found. It was retired on 2026-11-30" — reconfirmed live
   this session via the box popup's writing editor. Logged 2026-12-01, still not fixed, out of scope
   for Phase 13.

## Do not

Do not touch anything from Phase 0-12 (including the `story_themes` fix) -- all finished and
reconciled. Do not restart Phase 9. Do not call `lib/ai/` or any LLM from Phase 12's prediction
feature (hard rule 1). Do not touch the `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` Vercel env vars.
Do not push to `master` or merge any PR without Bobby's explicit go in that session. Do not delete
`generateBeatCardsAction`/`lib/ai/beats.ts` or `lib/ai/relative-timing.ts`'s `detectRelativeTimingLinks`
— both are still called directly (Beats board/canvas lane, and the new Interview Mode save action,
respectively). Do not reach for `react-resizable-panels` from npm for anything in this repo -- it is
a same-named but unrelated tab-list package on this registry, not the resizable split-pane library
of that name; the hand-rolled drag in `mini-wiki-sidebar.tsx` is the pattern to copy if another
resizable panel is needed. Do not fix the three bugs logged in the 2026-12-01 error log entry
(continuity check model, merge Undo, CSV import column drop) as part of Phase 13 — they're real but
out of scope for this phase; flag them to Bobby instead. Do not revive a standalone `items`
table or an `itemType` picker — items are `lore` rows now (`category = 'item'`), for good.

## Migrations

None pending. Stage 5's migration (drop `items`, add `item_ideas`) is already generated and applied
to the live database this session (`db/migrations/0021_loose_vivisector.sql`,
`db/migrations/0022_elite_black_knight.sql`).
