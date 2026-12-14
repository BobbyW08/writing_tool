# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Phase 13 (the page redesign) is Bobby's current top priority. Full spec, page-by-page design, and
global rules are in `traveler-wiki-build-plan.md`'s Phase 13 section — that is the only copy now
(the original design doc and wireframes were deleted 2026-12-14; see that date's error log entry).

Stage 1 (entity detail page) is merged to `master`. Stages 2-4 are all built on branch
`claude/phase-13-writing-sidebar` (PR #10 open for Stage 2; Stage 3/4 not yet pushed to that PR):
- Stage 2: Writing-screen mini-wiki sidebar.
- Stage 3: Story Builder Interview Mode overlay, fully replacing the old `StoryAiPanel` (review
  writing/facts stayed at the existing `/story-builder/[code]/review`), plus "Write draft" opening
  the Writing screen with a story-outline tab in the Stage 2 sidebar.
- Stage 4: story bands on the Master Timeline (`/timeline`, every existing event-level feature kept
  as-is) and the Stories list page rebuilt as a table-of-contents view.

`npm run build` is clean (zero errors). **Stages 2-4 are now browser-verified** — Bobby supplied
`.env.local`'s real credentials this session, and a Playwright pass against real data (76 real
stories, a real Story Builder box) exercised Interview Mode end-to-end (question generation,
accepting an AI suggestion, the beat landing correctly on the Beats board), the Master Timeline's
story bands, "Write draft"'s outline sidebar, and the Stories table-of-contents page. Two real bugs
surfaced and were fixed in the same session (story-band lane-packing math; an outline-sidebar title
grammar bug) — see the 2026-12-14 Playwright-pass error log entry for detail. Not yet pushed to
PR #10 or merged — that's still Bobby's call.

## Do this next

1. Get Bobby's go to push the Stage 3/4 commits onto PR #10 (or open a follow-up PR on the same
   branch) and merge. Nothing further needs to happen locally first — the build is clean and the
   Playwright pass is done.
2. Continue with Stage 6 (Home) or Stage 7 (Arc/Themes pages) next — neither needs a schema change.
   Confirm each stage's exact breakdown with Bobby before starting, same as Stages 3/4 were.
3. Stage 5 (Ideas pinboard + the Items→Lore migration) needs a real schema change and a migration
   path decided with Bobby first — do not start it without that conversation. Stage 8 (Manuscript
   removal) is already confirmed moot, no such route exists.
4. Separately, flag to Bobby (not fix as part of Phase 13):
   - The "editor options" line in the Writing screen's page-by-page spec (font size, spellcheck,
     font choice incl. DM Sans) — unclear whether this was already built in an earlier session;
     check before Stage 8 closes that page out.
   - The continuity check still fails live with "model: claude-sonnet-4-5 was not found. It was
     retired on 2026-11-30" — reconfirmed live this session via the box popup's writing editor.
     Logged 2026-12-01, still not fixed, out of scope for Phase 13.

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
