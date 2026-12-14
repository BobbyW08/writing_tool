# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

As of 2026-12-13: the `claude/phase-13-page-redesign` branch had gone stale (based on a 2026-11-29
commit, missing everything `master` gained since -- Phase 11/12, the left-sidebar move, the
`story_themes` fix) and carried uncommitted/duplicate work on top. It has been reconciled onto
current `master` on a fresh branch, `claude/phase-13-reconcile` -- see its PR for the full list of
what was kept, dropped or merged file by file. `npm run build` is clean. **Bobby wants Phase 13
(the page redesign) finished before anything else.**

**What Phase 13 has shipped so far, now on this branch:**
- `components/ai-sidebar.tsx`: the persistent right-hand AI rail on every record page, replacing
  the old inline tray (`components/ai-assist-bar.tsx`, now unused but not yet deleted -- confirm
  nothing else still imports it before removing). Holds Ask AI, Prompts, the EN5 interview
  free-write box (moved in from the old tray so `EntityCreateFlow`'s "Interview me" -> `?interview=1`
  redirect still works), the interview follow-up-questions panel (`interviewGaps`), and the
  proposals list.
- `components/sheet-editor.tsx`: sections are now collapsed by default, each with a bullet-point
  preview of what's already answered instead of a wall of empty fields (Bobby's original complaint),
  plus one icon per section. EN2's inline "+ Add a question" and the hide-question control both
  still work, now via the Phase 13 `setSheetKeyHiddenAction` (a dedicated per-entry hide, not piggy-
  backed on `saveSheetAnswerAction`).
- `lib/world/actions.ts`: `setSheetKeyHiddenAction` (Phase 13 stage 1a).
- `lib/ai/interview.ts` / `lib/ai/actions.ts`: `generateInterviewFollowups`/`answerInterviewFollowup`
  (ask one follow-up question per uncovered sheet section after an interview free-write, answer it
  directly with no extra AI call -- still queued through the accept/reject proposal flow, hard rule 1).

**Known loose end from the reconciliation:** `startInterviewAction` (`lib/ai/actions.ts`) has no
caller right now -- its one caller, `components/new-entity-choice.tsx`, was deleted as a redundant,
pre-EN6 duplicate of `entity-create-flow.tsx`. Decide whether `EntityCreateFlow`'s "Interview me"
step should call it (skipping the record-detail-page redirect and running the free-write right there
in the create flow) or whether it's dead code to remove.

## Do this next

Ask Bobby to review and merge the reconciliation PR first (link given in the PR message), then pick
up Phase 13 from where its own section of `traveler-wiki-build-plan.md` leaves off: the global rule
is that all AI content lives in the right-hand `AiSidebar`, never inline, on every record page. Work
through the page-by-page list there page by page, checking the real UI in a browser after each page
(not just `npm run build`) before moving to the next. Confirm with Bobby before stepping past what
the plan already lays out.

## Do not

Do not touch anything from Phase 0-12 (including the `story_themes` fix) -- all finished and
reconciled. Do not restart Phase 9. Do not call `lib/ai/` or any LLM from Phase 12's prediction
feature (hard rule 1). Do not touch the `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` Vercel env vars.
Do not push to `master` or merge any PR without Bobby's explicit go in that session. Do not delete
`components/ai-assist-bar.tsx` or `components/interview-box.tsx`'s old call sites without checking
nothing else still imports them.

## Migrations

None pending.
