# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

PR #10, #11 (retired-model fix, now using `claude-sonnet-5`) and #12 are all merged to `master`.
Phase 13 Stages 1-6 are done and live. Stage 8 is done on branch
`claude/phase-13-stage-8-editor-options` (not yet a PR): Manuscript removal was already moot (no
such route or links exist), and the Writing screen now has an "Aa" editor-options button (font
choice incl. DM Sans via `lib/fonts.ts`, size, spellcheck), persisted to `localStorage`. `npm run
build` clean. Full spec, page-by-page design, and global rules are in
`traveler-wiki-build-plan.md`'s Phase 13 section — that is the only surviving copy.

Stage 7 ("Arc page generalized to any entity... a location can rise and fall too", plus a Themes
page) is **blocked on a scope question put to Bobby, not yet answered.** The existing `arcs`/
`eventArcs` system (step AR) already has its own detail page (`/arcs/[slug]`, events-in-order with
per-event roles) and Themes page (`/themes`, each theme beside the arcs/events/stories taking a
stance) — neither was ever character-specific, so there's nothing obvious to "generalize." The more
likely reading is a new feature: a timeline tab *on a character/location's own entry page* showing
that entity's own events (via `event.involves`) auto-tagged by role, no separate Arc record
required — but that's materially different work, so don't guess; see the 2026-12-15 working log
entry for the full reasoning already sent to Bobby.

## Do this next

1. **Get Bobby's answer on Stage 7's scope**, then build whichever of the two readings above he
   confirms (or something else he describes). Don't start Stage 7 before that answer lands.
2. Once Stage 7 is confirmed and built, open a PR for `claude/phase-13-stage-8-editor-options`
   (rename/retarget the branch if Stage 7 ends up as a separate PR — Bobby's call) and get his go
   to merge.
3. The two other bugs in the 2026-12-01 error log entry (Story Builder merge-toast Undo; Tables CSV
   import silently dropping unmatched columns) are still open — flag to Bobby, don't fix as a
   page-redesign stage unless asked.
4. Once Stage 7 lands, Phase 13 is fully complete (all 8 stages) — confirm that with Bobby and
   close out the "CURRENT TOP PRIORITY" framing in the build plan's Phase 13 section.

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
resizable panel is needed. Do not revive a standalone `items` table or an `itemType` picker — items
are `lore` rows now (`category = 'item'`), for good. Do not change `quick_suggestions`'s model —
Bobby only confirmed `claude-sonnet-5` for the three tasks already flagged broken.

## Migrations

None pending.
