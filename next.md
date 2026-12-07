# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

As of 2026-12-07, `master` is fully reconciled and up to date: Phases 0-12 (Phase 11's PR #5, PR #6's
left-sidebar reorg, PR #3's AI-provider pin, Phase 12's predictive word completion, all merged via
PR #7) plus the `story_themes` fix below (PR #8, both merged 2026-12-07). `tsc --noEmit`, `npm run
build`, `npm run test:predict-index`, and a `scripts/rebuild-links.ts --dry-run` are all clean on
`master`. Local `master` is fast-forwarded to match; `claude/phase-11`, `claude/phase-12`,
`integration-staging`, and `fix-story-themes` are deleted locally. The remote copies of the first
three (plus `claude/fix-ai-direct-anthropic` and `claude/left-sidebar-tree`) are still on GitHub,
cleanup left to Bobby.

**Resolved this session: the `story_themes` gap.** EN4 (Phase 11) had added the `story_themes`
table/migration but no action, query, UI, or link-index sync. Built to mirror `arc_themes`/
`event_themes` exactly:
- `lib/arcs/queries.ts`: `getStoryThemes(storyId)`, `getThemeStories(themeId)`, and `storyCount`
  added to `getAllThemesWithInverse`'s `ThemeWithInverse` type.
- `lib/arcs/actions.ts`: `setStoryThemeAction`/`removeStoryThemeAction`, same pattern as
  `setArcThemeAction`/`removeArcThemeAction` (`syncLinksForRecord('stories', storyId)` after write).
- `lib/graph/sync.ts`: `extractStoryThemesLinks`, wired into `computeOwnedLinks`'s `stories` branch
  (type `storyTheme`, mirrors `extractArcThemesLinks`).
- `lib/world/actions.ts`: `deleteEntityAction` now cleans up `story_themes` rows when a story or a
  theme is deleted (new `stories` branch; added to the existing `themes` branch alongside
  `arcThemes`/`eventThemes`).
- UI: a `LinkedPicker` "Themes" section on `/stories/[code]` (Overview tab, same spot as the
  Claim/"Still to decide" fields on the arc/event pages), and a "Stories" block on `/themes`'s
  `ThemeSide`, mirroring the existing Arcs/Events blocks.
- `CLAUDE.md` hard rule 22 updated: it previously said "arc and theme links attach to events" --
  no longer true since EN4. Now notes theme links also attach to arcs and (since EN4) directly to
  stories.
- Browser-verified live with Playwright: set a theme + stance on S1, confirmed it rendered, survived
  a reload, showed up on the theme's own page under "Stories", and removed cleanly with no residue
  (confirmed via a direct re-check and a clean `rebuild-links.ts --dry-run` matching the pre-test
  baseline exactly, 81 links/384 records). One false-negative in the test script itself (the removed
  theme's name still matched the now-reopened `<option>` in the picker's own dropdown) was diagnosed
  and confirmed not a product bug via a second, targeted check.
- **Not done, out of scope for this fix, flagged in the new code's own comment:** deleting a story
  still orphans its `story_involves`/`story_dramatizes`/`beats` rows -- pre-existing, no DB-level
  cascade on any of the three, found while adding the `stories` branch to `deleteEntityAction` but
  not fixed here.
- `tsc --noEmit`, `npm run build`, and `scripts/rebuild-links.ts --dry-run` all clean throughout.

**Done this session: full-site Playwright pass.** Two scripted passes (not committed, deleted after
running) against the real dev server and live `APP_DATABASE_URL`, logged in:
- **Route sweep** -- every route under `app/(app)/` with a real record code where one exists (both
  list and detail pages for all eight world collections, events, stories (plus `/beats`), arcs
  (plus `/coverage`), themes, timeline, node map, story board, story builder (plus `/pick` and
  `/review`), maps, chronicles, boards, tables, compilations, snippets, the writing studio, gaps,
  link health, continuity, review, search, AI inbox, and every collection's `/new` form) plus
  console/page-error capture. **57/57 OK** -- no 404s, no 500s, no client-side exceptions, no
  console errors anywhere.
- **Interactive pass** on the trickier stateful features: the Story page's four tabs (Overview/
  Connections/Timeline/Writing) switch correctly; the Writing Studio's Lexical editor loads and
  Phase 12's predictive ghost-text completion fires correctly at the document frontier (typed "Ser"
  at the end of a real document, got back ghost text "o", completing "Sero" -- a real entity in the
  corpus, matched by `lib/studio/predict-index.ts`'s unigram/bigram index, not by special-casing
  entity names); `/search` returns real matches; clicking a World Tree entry navigates correctly;
  `/node-map`'s React Flow canvas renders. **No bugs found** -- two of my own test's checks initially
  misread as failures and were run back down to confirms, not bugs (see below).
- **Two false alarms, run down and confirmed not bugs:** (1) the ghost-text check first failed
  because the test pressed `End` (end of line) instead of `Ctrl+End` (end of document) before
  typing -- the feature only predicts at the absolute document frontier (`editor.tsx`'s
  `refreshGhost`, "only at the frontier"), which is correct, deliberate behavior, not a bug; fixed
  the test's cursor placement and it passed. (2) `/story-builder/S76` didn't render a canvas because
  that specific story doesn't have one built yet -- the route is a per-story decision page
  ("Write it myself" / "Use the Story Builder" / "Review what I have so far"), and its own copy
  says plainly "the canvas is not built yet" for a story without one, routing to `/stories/[code]/
  beats` instead. Working as designed; just not the right story to test the canvas itself against
  (no story in the current data happens to have a built Story Builder canvas to click into).
- Confirmed separately in the `story_themes` work above: live-verified add/persist/reverse-lookup/
  remove on `/stories/[code]` and `/themes`.

**Not covered in this pass** (empty in the current data, so nothing to click through): map pins
(`/pins/[code]`, 0 `map-pins` rows), a real chronicle, a real table, a continuity flag -- the list
pages for all of these render fine with an empty state, but no detail page could be exercised with
real data. Also not covered: drag-and-drop on any canvas, the AI proposal accept/reject flow in
`/ai-inbox` (no pending proposals existed to act on), and compilation reordering.

## Do this next

Nothing queued. Ask Bobby what's next -- nothing past Phase 12 (and this session's `story_themes`
fix) is approved to start. Do not pick the next build-order item on your own initiative.

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, Phase-10-, EN-, BD- or Phase-12-related -- those are
finished. Do not restart Phase 9. Do not call `lib/ai/` or any LLM from Phase 12's prediction feature,
in either the mid-word or word-boundary path (hard rule 1) -- this is non-negotiable for any future
work touching that feature. Do not touch the `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` Vercel env
vars -- Bobby handles Vercel himself. Do not push to `master` or merge any PR without Bobby's
explicit go in that session. Do not fix the `story_involves`/`story_dramatizes`/`beats` orphan-on-
delete gap noted above without being asked -- it's logged, not approved as a task.

## Still outstanding (lower priority, flagged previously)

A stray file `2026-11-28-entity-redesign-design.md` may still sit at the repo root on some branches.
It's Phase 11's own source design doc, already fully merged into `traveler-wiki-build-plan.md`'s
Phase 11 section. Deleting it needs Bobby's go-ahead since removing files is blocked by the auto-mode
destructive-action guard. Also outstanding: whether to delete the now-merged remote branches
(`claude/phase-11`, `claude/phase-12`, `claude/fix-ai-direct-anthropic`, `claude/left-sidebar-tree`,
`integration-staging`) -- left alone, not explicitly asked for.

## Migrations

None pending. `story_themes`'s migration (`0020_fair_romulus.sql`) was already applied live before
this session; this session's `story_themes` fix needed no schema change, only application code.
