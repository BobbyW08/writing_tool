# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Everything through step AR (arcs, themes, motifs) is built, merged to `master` (PR #2, commit
`6a4cf69`) and live in production. Production auto-promotion was fixed by Bobby in the Vercel
dashboard; keep an eye on it after the next merge in case it is still not fully reliable.

Phase 9 (Cartographer Studio design) is **skipped** at Bobby's request (2026-11-28). Nothing from it
is in the codebase. Do not restart it without Bobby asking. He does want **switchable themes**
later, as a separate feature; that sits under "Not scheduled" in the plan, not in this task.

**Phase 10 (B1-B7, the 2026-11-28 backlog) is done.** All seven steps are built, browser-verified,
and checked off in the "Phase 10: Backlog features and fixes" section of
`traveler-wiki-build-plan.md`: B1 (world tree drag-to-reparent fix), B2 (six more Story Builder AI
helper chips), B3 (relative timing links via `aiProposals`), B4 (`locations.foundedYear` on the
canvas), B5 (era band background images), B6 (drag-to-reorder beat cards on the story map board),
B7 (hide timeline sub-events until zoomed in). **Gate B itself is not yet checked off** -- that's
commit, merge to `master`, and a production check after merge. Do that first, before starting
Phase 11.

The B4 migration-tracking gap is resolved: `0019_cuddly_radioactive_man` (adds
`locations.founded_year`) had been applied directly via the Neon MCP, so Drizzle's own
`__drizzle_migrations` table didn't have a row for it (19 rows instead of 20). The missing tracking
row has now been inserted (hash and timestamp matching `db/migrations/meta/_journal.json`), and the
table has 20 rows. `drizzle-kit migrate` will no longer try to re-apply 0019 on the next production
deploy, so Gate B's merge-and-deploy step for PR #4 is unblocked.

## Do this next

### 0. Close out Phase 10
Commit the B1-B7 work (one branch, or per-step commits per `next.md`'s usual rule), push, open a PR,
merge to `master`, and confirm it's live in production. Check off Gate B in the plan once done.

### 1. Fix the CRLF/LF line-ending mismatch
141 tracked files currently show as modified with no real content change -- a `core.autocrlf` /
`.gitattributes` mismatch is flipping line endings on checkout. Add a `.gitattributes` that pins
text files to `LF` (matching whatever the repo's committed files actually use), normalize the
working tree, and commit the result as its own cleanup commit before opening any more feature PRs,
so future diffs stay clean. Quick, do it right after Gate B and before starting Phase 11.

### 2. Phase 11: Entity pages, interview-assisted creation, and the Story board
Full detail is in the "Phase 11" section of `traveler-wiki-build-plan.md` (merged from Bobby's
design doc `2026-11-28-entity-redesign-design.md`). Bobby has said go on this being next, but it is
**not yet stepped** -- before writing code, break it into step codes (the plan suggests nothing;
use your judgment, following the SB/AR precedent of one letter-prefixed code per step) and confirm
the breakdown with Bobby, same as AR and SB were before their first commit.

Two independent tracks, same visual language, same `WorldTreeAside` sidebar unchanged on the left:

- **Track A -- entity record pages.** Reedsy-Studio-style calmer layout (quick-facts strip,
  archetype/kind badge and picker, icon + one-line hint per sheet question, inline
  add-question/add-group/add-attribute, a hide (x) per question). Archetype/kind reuses
  `characters.role` / `locations.kind` (currently free text, unused) to pick a template variant in
  `lib/sheets/templates.ts` -- no new template engine. New "Interview or Manual" flow on entity
  creation: a free-write box feeds a new `interview` `AiTask` that proposes answers into the normal
  `ai_proposals` queue (accept/reject one at a time, hard rule 1 -- nothing bulk-applied), asking
  short follow-up questions for template sections the free-write didn't cover. Full archetype
  catalog (characters, locations, cultures/races/languages/events, factions, items, lore including
  narrative-device variants) is listed in the plan. One schema change already resolved by Bobby:
  new `story_themes` join table (`storyId`, `themeId`, `stance`), same shape as `arc_themes` /
  `event_themes`, so a short story can carry its own theme(s) independent of its arc. Ask Bobby
  before generating that migration.
- **Track B -- the Story page as a board.** `/stories/[code]` keeps the World Tree on the left; the
  main panel becomes a board (one column per `PLOT_TEMPLATES` stage, beats as cards, under the
  existing `boards` mechanism, no new board type). Dragging a card between columns changes
  stage/order only, never year. Also resolved by Bobby: locking a story (`stories.status`, already
  exists) plus a new read-only overlap query -- for a given story, find other stories whose year
  range overlaps it and share a character via `storyInvolves`, surfaced as a badge/panel on the
  board. No new table for this.

Several things are explicitly left to the builder (not yet decided) -- see the end of the Phase 11
section: where hidden-question keys live, exact question wording, the controlled-vocabulary table
shapes (traits/wounds/motivations), the Reedsy-inspired visual tokens, and whether "Add new entity"
is a modal/drawer/page. Use judgment, follow existing patterns, don't ask Bobby to decide things the
plan already left open.

### 3. Phase 12: Predictive inline word completion
Comes after Phase 10 and Phase 11 in this file's order -- do not start it before Phase 11 is at
least underway, unless Bobby reorders. Full detail, including the phased P1-P5 implementation plan,
is in the "Phase 12" section of `traveler-wiki-build-plan.md` (merged from Bobby's design doc
`2026-11-28-predictive-word-completion-design.md`). Also **not yet stepped**, held until Bobby says
go.

Gmail-Smart-Compose-style inline ghost text in the Lexical writing editor: type 3+ letters, see the
likely rest of the word, space or Tab commits it, any other keystroke drops it. Trained only on
Bobby's own corpus (a new personal n-gram table, `lib/studio/predict-index.ts`, pure functions
mirroring `name-index.ts` -- no LLM call per keystroke, no call to `lib/ai/`). Entity names get a
ranking boost and commit as a `MentionNode`, same as the existing UX0 autocomplete, which this is
additive to, not a replacement for. Three open questions for Bobby are listed at the end of the
Phase 12 section (minimum-frequency threshold, whether Tab also commits, appetite for a phase-2
"predict the next word before it's typed" extension) -- ask before or during P1, they don't block
starting the pure prediction module.

## Migrations

Any schema change (Phase 11's `story_themes` table, or anything Phase 12 turns out to need) is
blocked from being run by the agent against `APP_DATABASE_URL` directly -- the auto-mode classifier
treats `drizzle-kit migrate` as a destructive-DB-action risk. Propose the shape to Bobby first; he
either applies it by hand or it runs on deploy through the `vercel-build` script. If a migration is
additive-only and blocked the same way `0019` was, say so plainly rather than quietly working around
it with a direct SQL `ALTER TABLE` -- and if you do (because `drizzle-kit migrate` itself is
blocked), flag that `__drizzle_migrations` is now out of sync, the same gap left open from B4.

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, or Phase-10-B-related beyond what Phase 11/12 needs
to build on top of it. Do not restart Phase 9. Do not build switchable themes or bulk change of
type without being asked. Do not start Phase 12 work before Phase 11 unless Bobby says to reorder.
