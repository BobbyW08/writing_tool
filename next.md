# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

**Phase 13 (page redesign) is fully done — all 8 stages.** PR #10, #11 and #12 are merged to
`master`. Stages 7 and 8 are both built on branch `claude/phase-13-stage-8-editor-options`
(not yet a PR as of this entry):
- Stage 8: Manuscript removal confirmed moot (no such route); Writing screen "Aa" editor-options
  button (font incl. DM Sans, size, spellcheck), persisted to `localStorage`.
- Stage 7: Bobby confirmed the Arc/Themes system was never character/location-specific, so there
  was nothing to "generalize" — the Arc detail page (AR3) and Themes page (AR5) already covered
  that. The one real gap was AI-proposed role tags: `lib/ai/arc-roles.ts` + a new `arc_role`
  proposal kind, `components/arc-role-sidebar.tsx`'s "Suggest roles" button on `/arcs/[slug]`.

`npm run build` and `tsc --noEmit` both clean. **Not yet browser-verified live** — this session has
no `APP_DATABASE_URL`/`ANTHROPIC_API_KEY`. Full detail in the 2026-12-15 working log entry.

## Do this next

1. **Open a PR for `claude/phase-13-stage-8-editor-options`** (covers both Stage 7 and Stage 8) and
   get Bobby's go to merge. Before calling it done, verify live: the editor-options popover actually
   changes the writing surface's font/size/spellcheck and persists across a reload; `/arcs/[slug]`'s
   "Suggest roles" button actually returns sensible role proposals against a real arc with real
   events, and accepting one actually updates the event's role shown in the "Events, in order" list.
2. Phase 13 has no further stages. Confirm with Bobby what's next — the two open bugs below, or a
   new phase.
3. The two bugs in the 2026-12-01 error log entry that are still open (Story Builder merge-toast
   Undo; Tables CSV import silently dropping unmatched columns) have no owner yet — ask Bobby if
   he wants either fixed now.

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
Bobby only confirmed `claude-sonnet-5` for the three tasks already flagged broken. Do not build a
character/location-specific arc view — Bobby confirmed the existing arc/event system was never
meant to be entity-scoped.

## Migrations

None pending.
