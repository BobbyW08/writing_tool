# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

PR #10 is merged to `master`. Phase 13 stages 1, 2, 3, 4 and 6 are all done and live on `master`:
entity detail page, Writing-screen mini-wiki sidebar, Story Builder Interview Mode overlay, Master
Timeline story bands + Stories table-of-contents, and Home's writing-stats panel. Full spec,
page-by-page design, and global rules are in `traveler-wiki-build-plan.md`'s Phase 13 section — that
is the only surviving copy (the original design doc and wireframes were deleted 2026-12-14).

Separately, on branch `claude/fix-retired-model-id` (not yet a PR, not yet merged): fixed the
2026-12-01 "model claude-sonnet-4-5 was retired" bug Bobby confirmed should move to Sonnet 5.5. Two
code changes (`lib/continuity/analyze.ts`'s `MODEL` fallback, `lib/ai/types.ts`'s `DEFAULT_MODELS`
for `deep_suggestions`/`writing_review`/`interview`) plus a new one-off script,
`scripts/fix-retired-model-ids.ts`. **`npm run build` clean, but this is NOT fixed live yet** — see
"Do this next" below, item 1. This fix is deliberately on its own branch, separate from Phase 13,
since it isn't page-redesign scope.

## Do this next

1. **Finish the retired-model fix.** The code change alone does not fix Bobby's live app: the
   `ai_settings` table persists a model per task on first use and `getModelForTask()` always prefers
   that stored row over `DEFAULT_MODELS` in code. Bobby (or a session with `.env.local`'s real
   credentials) needs to run `npx tsx --env-file=.env.local scripts/fix-retired-model-ids.ts` once
   against the real database to actually move the three already-used tasks off the retired model.
   Then open a PR for `claude/fix-retired-model-id` and get Bobby's go to merge it.
2. Continue with Phase 13 Stage 7 (Arc/Themes pages) next — no schema change needed (`arcs`/`themes`
   tables already exist from step AR). Confirm the exact breakdown with Bobby before starting, same
   as every other stage this phase.
3. Stage 5 (Ideas pinboard + the Items→Lore migration) needs a real schema change and a migration
   path decided with Bobby first — do not start it without that conversation. Stage 8 (Manuscript
   removal) is already confirmed moot, no such route exists, though the Writing screen's "editor
   options" line (font size, spellcheck, font choice incl. DM Sans) still needs checking before that
   page is considered closed out — unclear whether it was already built in an earlier session.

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
— Bobby only confirmed Sonnet 5.5 for the three tasks already flagged broken, not a blanket model bump.

## Migrations

None pending. The eventual Items -> Lore move (stage 5) will need one; not started.
