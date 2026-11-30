# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Phase 11 (both Track A, `EN1`-`EN7`/Gate EN, and Track B, `BD1`-`BD4`/Gate BD) is fully built and
browser-verified, on branch `claude/phase-11`. The migration this phase needed
(`db/migrations/0020_fair_romulus.sql`, adding `beats.stage` and `story_themes`) is confirmed applied
live on `APP_DATABASE_URL` and correctly tracked in `__drizzle_migrations` -- no outstanding sync gap.
`tsc --noEmit`, `npm run build`, and a `scripts/rebuild-links.ts` dry run are all clean against the
live database.

**PR #5**, `https://github.com/BobbyW08/writing_tool/pull/5`, `claude/phase-11` into `master`, is
open and ready to merge. Do not merge it yourself; that's Bobby's call.

On 2026-11-30, four fixes were committed and pushed to the same `claude/phase-11` branch, updating
PR #5 in place, all browser-verified live (see the Working log's second 2026-11-30 entry and the
error log for detail):
1. Year-label overlap at low zoom on the Story Builder canvas and Master Timeline -- both now use a
   shared "nice step" picker (`lib/year-step.ts`) so labels thin out to round intervals (50/100/200
   years, etc.) instead of stacking.
2. Story Builder box not moving after editing a date on the entity's own page without a manual
   refresh -- added the missing `revalidatePath('/story-builder')` in `updateFieldAction`.
3. No coarse timeline navigation -- added a "Jump to year" input and +/-100-year buttons on the
   Master Timeline page.
4. Case-sensitive name search made "Sero" fail to match C1, stored as `"SERO"`, in the Story
   Builder's Characters/Locations/etc. linker (`InvolvesQuestion`) -- switched `like` to `ilike` in
   `resolveCodeLookup` (`lib/world/queries.ts`), the one shared lookup several UI entry points funnel
   through (chronicle config, event pins editor, map canvas, Story Builder box popup).

## Resolved on 2026-11-30: ANTHROPIC_API_KEY on Preview, and a global "+ Create" entry point

The Vercel `ANTHROPIC_API_KEY`-missing-on-Preview diagnosis (Vercel project `writing_tool`,
`prj_kNAhxhhzGCWnHoJHTHpu7NrjBJlE`) was handed to Bobby -- he said he's handling Vercel himself
("im all set with vercel"), so no session should touch that env var unless he says otherwise later.

On interview mode: Bobby confirmed what he wants is a single entry point that asks "what do you want
to create?" (story, character, location, event, etc.) before going into that type's create flow.
Built and shipped: `components/create-picker.tsx`, a "+ Create" popover in the global left nav
(`app/(app)/layout.tsx`, under the "Story Builder" button) listing all ten collections, each linking
to `/{collection}/new` -- the same route the World Tree's "+ Add" already uses, landing on the
existing `EntityCreateFlow` (name/archetype, then "Interview me" vs "Fill it in myself") unchanged.
Browser-verified live and pushed to `claude/phase-11`, updating PR #5. See the Working log's third
2026-11-30 entry for detail. The idea-to-story canvas conversion (`convertBeatToEntityAction`) still
does not launch interview mode -- that's unchanged and still by design, not part of this fix.

## Do this next

1. Check whether the Phase 11 PR (#5) has been reviewed/merged. If merged, pull `master` and confirm
   nothing regressed (`tsc --noEmit`, `npm run build`).
2. Ask Bobby whether to start Phase 12 (predictive inline word completion -- design is already
   approved in the plan, but he has not yet said "go" to actually start building it) or something
   else. Do not start Phase 12 work on your own initiative; it is explicitly held for his word, same
   as Phase 11 and step AR were before it.
3. If Bobby says go on Phase 12, start at **P1** (the plan's own phased list, Phase 12 section):
   `lib/studio/predict-index.ts` as a pure module (`buildPredictIndex`, `foldInWord`,
   `predictCompletion`), unit-tested with a standalone script following the `drop-position.ts`
   precedent -- no DB, no editor yet. Give it its own step codes in this file once he confirms.

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, or Phase-10-B-related. Do not restart Phase 9. Do
not build switchable themes or bulk change of type without being asked. Do not start Phase 12 work
before Bobby explicitly says go, even though Phase 11 is now fully gated. Do not merge the Phase 11
PR yourself, and do not push to `master` directly. Do not touch the `ANTHROPIC_API_KEY` Vercel env
var -- Bobby is handling that himself.

## Still outstanding (lower priority, flagged previously)

A stray file `2026-11-28-entity-redesign-design.md` sits at the repo root. It's Phase 11's own
source design doc, already fully merged into `traveler-wiki-build-plan.md`'s Phase 11 section.
Deleting it needs Bobby's go-ahead (or his own approval of the delete) since removing files is
blocked by the auto-mode destructive-action guard.

## Migrations

Any future schema change is blocked from being run by the agent against `APP_DATABASE_URL` directly
-- the auto-mode classifier treats a live-DB write (including `drizzle-kit migrate` and any raw SQL
equivalent) as a destructive-action risk, correctly. Propose the shape to Bobby first; he either
applies it by hand or it runs on deploy through the `vercel-build` script. Say so plainly rather than
quietly working around it.
