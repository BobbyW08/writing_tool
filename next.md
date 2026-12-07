# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

As of 2026-12-07, `master` is fully reconciled: Phases 0-12 (including Phase 11's PR #5, PR #6's
left-sidebar reorg, PR #3's AI-provider pin, and Phase 12's predictive word completion) are all
merged, via PR #7 (`https://github.com/BobbyW08/writing_tool/pull/7`, merged 2026-12-07). `tsc
--noEmit`, `npm run build`, `npm run test:predict-index`, and a `scripts/rebuild-links.ts --dry-run`
are all clean. All now-merged branches (`claude/phase-11`, `claude/phase-12`, `integration-staging`)
are deleted locally; the remote copies (plus `claude/fix-ai-direct-anthropic` and
`claude/left-sidebar-tree`) are still on GitHub, cleanup left to Bobby.

**PR #8, the `story_themes` fix below, is open but not yet merged** (`https://github.com/BobbyW08/
writing_tool/pull/8`) -- the auto-mode guard blocked `gh pr merge 8` the same way it blocked the
first `gh pr merge 3`/`7` attempts, and this time it wasn't retried through since the session moved
on to the Playwright pass per Bobby's own ordering. Needs Bobby's merge.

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

## Do this next

**In progress / do next: full-site Playwright pass + report**, per Bobby's instruction this session.
Go through every route in `app/(app)/` (see `traveler-wiki-build-plan.md`'s "Active routes" list in
the Working log's "Data layer files" section, and the nav in `app/(app)/layout.tsx`, for the full
list) with Playwright against the real dev server and live `APP_DATABASE_URL`, logged in, covering at
minimum: Home, World Tree sidebar + every collection's list and at least one entry page per
collection (including an archetype-templated one from Phase 11), the Writing Studio (`/write`,
including Phase 12's predictive completion), Timeline, Story Builder canvas, the Story page (Overview/
Connections/Timeline/Writing tabs, including the new Themes picker), Themes, Arcs, Node map,
Relationship view, Maps, Chronicles, Boards, Tables, Gaps, Continuity inbox, Link health, Search, and
the login/logout flow. Report findings back to Bobby directly (do not write a new standalone report
file -- this is not one of the three kept docs); log any real bug found in the error log the same
session it's found, fix it if small and clearly in scope, and flag anything larger for Bobby's call
rather than fixing unprompted. Clean up any test data created during the pass, the same as every
other browser-verification session in this project's history has.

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
