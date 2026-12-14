# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Phase 13 (the page redesign) is Bobby's current top priority. Full spec, page-by-page design, and
global rules are in `traveler-wiki-build-plan.md`'s Phase 13 section — that is the only copy now
(the original design doc and wireframes were deleted 2026-12-14; see that date's error log entry).

Stage 1 (entity detail page) is merged to `master`. Stages 2, 3, 4 and 6 are all built on branch
`claude/phase-13-writing-sidebar`, pushed to PR #10, `npm run build` clean and browser-verified with
Playwright against real data (Bobby supplied `.env.local`'s real credentials this session):
- Stage 2: Writing-screen mini-wiki sidebar.
- Stage 3: Story Builder Interview Mode overlay, fully replacing the old `StoryAiPanel` (review
  writing/facts stayed at the existing `/story-builder/[code]/review`), plus "Write draft" opening
  the Writing screen with a story-outline tab in the Stage 2 sidebar.
- Stage 4: story bands on the Master Timeline (`/timeline`, every existing event-level feature kept
  as-is) and the Stories list page rebuilt as a table-of-contents view.
- Stage 6: Home's writing-stats panel. The page's other three spec pieces ("What do you want to work
  on?" cards, "Continue where you left off", the AI-surfaced gap) already existed from step UX1, and
  quick-create shortcuts already existed as the global "+ Create" nav button -- so this stage was
  just the one missing panel (`getWritingStats()` in `lib/studio/queries.ts`).

Two real bugs surfaced during the Stage 3/4 Playwright pass and were fixed the same session
(story-band lane-packing math; an outline-sidebar title grammar bug) — see the 2026-12-14
Playwright-pass error log entry for detail. PR #10's title/description were rewritten to cover the
full Stage 2-4 scope (it previously only described Stage 2). **Not yet merged — that's Bobby's call.**

## Do this next

1. Get Bobby's go to merge PR #10.
2. Continue with Stage 7 (Arc/Themes pages) next — no schema change needed (`arcs`/`themes` tables
   already exist from step AR). Confirm the exact breakdown with Bobby before starting, same as
   every other stage this phase.
3. Stage 5 (Ideas pinboard + the Items→Lore migration) needs a real schema change and a migration
   path decided with Bobby first — do not start it without that conversation. Stage 8 (Manuscript
   removal) is already confirmed moot, no such route exists, though the Writing screen's "editor
   options" line (font size, spellcheck, font choice incl. DM Sans) still needs checking before that
   page is considered closed out — unclear whether it was already built in an earlier session.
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
out of scope for this phase; flag them to Bobby instead.

## Migrations

None pending. The eventual Items -> Lore move (stage 5) will need one; not started.
