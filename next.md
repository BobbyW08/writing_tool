# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

PR #10 and PR #12 are both merged to `master`. Phase 13 stages 1-6 are all done and live:
entity detail page, Writing-screen mini-wiki sidebar, Story Builder Interview Mode overlay, Master
Timeline story bands + Stories table-of-contents, Home's writing-stats panel, and Stage 5 (Items →
Lore migration, Ideas pinboard — `items` table dropped entirely, `'item'` is now a `lore` category,
`I` prefix retired but still resolves via `code_history`). Full spec, page-by-page design, and global
rules are in `traveler-wiki-build-plan.md`'s Phase 13 section — that is the only surviving copy (the
original design doc and wireframes were deleted 2026-12-14).

Separately, on branch `claude/fix-retired-model-id` (PR #11, open, not yet merged): fixed the
2026-12-01 "model claude-sonnet-4-5 was retired" bug. Bobby first said Sonnet 5.5, then corrected to
**`claude-sonnet-5`** (not 5.5) — that's the id now in the code. Two code changes
(`lib/continuity/analyze.ts`'s `MODEL` fallback, `lib/ai/types.ts`'s `DEFAULT_MODELS` for
`deep_suggestions`/`writing_review`/`interview`) plus a new one-off script,
`scripts/fix-retired-model-ids.ts`. **`npm run build` clean, but this is NOT fixed live yet** — see
"Do this next" below, item 1. This fix is deliberately on its own branch, separate from Phase 13,
since it isn't page-redesign scope.

## Do this next

1. **Finish the retired-model fix.** The code change alone does not fix Bobby's live app: the
   `ai_settings` table persists a model per task on first use and `getModelForTask()` always prefers
   that stored row over `DEFAULT_MODELS` in code. Bobby (or a session with `.env.local`'s real
   credentials) needs to run `npx tsx --env-file=.env.local scripts/fix-retired-model-ids.ts` once
   against the real database to actually move the three already-used tasks off the retired model.
   Then get Bobby's go to merge PR #11.
2. Continue with Phase 13 Stage 7 (Arc page generalized to any entity; Themes page) — no schema
   change needed (`arcs`/`themes` tables already exist from step AR). Confirm the exact breakdown
   with Bobby before starting, same as every other stage this phase.
3. Stage 8 (Manuscript removal) is already confirmed moot — no such route exists — though the
   Writing screen's "editor options" line (font size, spellcheck, font choice incl. DM Sans) still
   needs checking before that page is considered closed out.
4. The two other bugs in the 2026-12-01 error log entry (Story Builder merge-toast Undo; Tables CSV
   import silently dropping unmatched columns) are still open and out of scope for Phase 13 — flag
   to Bobby, don't fix as part of a page-redesign stage.

## Do not

Do not touch anything from Phase 0-12 (including the `story_themes` fix) -- all finished and
reconciled. Do not restart Phase 9. Do not call `lib/ai/` or any LLM from Phase 12's prediction
feature (hard rule 1). Do not touch the `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` Vercel env vars.
Do not push to `master` or merge any PR without Bobby's explicit go in that session. Do not delete
`generateBeatCardsAction`/`lib/ai/beats.ts` or `lib/ai/relative-timing.ts`'s `detectRelativeTimingLinks`
— both are still called directly (Beats board/canvas lane, and Interview Mode's save action,
respectively). Do not reach for `react-resizable-panels` from npm for anything in this repo -- it is
a same-named but unrelated tab-list package on this registry, not the resizable split-pane library
of that name; the hand-rolled drag in `mini-wiki-sidebar.tsx` is the pattern to copy if another
resizable panel is needed. Do not change `quick_suggestions`'s model as part of the retired-model fix
— Bobby only confirmed `claude-sonnet-5` for the three tasks already flagged broken, not a blanket
model bump. Do not revive a standalone `items` table or an `itemType` picker — items are `lore` rows
now (`category = 'item'`), for good.

## Migrations

None pending. Stage 5's migration (drop `items`, add `item_ideas`) is already generated and applied
to the live database (`db/migrations/0021_loose_vivisector.sql`,
`db/migrations/0022_elite_black_knight.sql`).
