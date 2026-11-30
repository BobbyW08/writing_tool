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

Bobby asked (2026-11-30) for a PR to be opened for Phase 11. That PR was opened this session:
**PR #5**, `https://github.com/BobbyW08/writing_tool/pull/5`, `claude/phase-11` into `master`. Do
not merge it yourself; that's Bobby's call.

Also on 2026-11-30, three UX fixes (year-label overlap at low zoom on the Story Builder canvas and
Master Timeline; Story Builder box not moving after editing a date on the entity's own page without
a manual refresh; jump-to-year/+-100-year navigation on the Master Timeline) plus one bug Bobby found
live (case-sensitive name search made "Sero" fail to match C1, stored as `"SERO"`, in the Story
Builder's Characters/Locations/etc. linker) were committed and pushed to the same `claude/phase-11`
branch, updating PR #5 in place. All browser-verified live; see the Working log's second
2026-11-30 entry and the error log for detail. Not merged by this session.

Also flagged to Bobby and still outstanding: a stray file `2026-11-28-entity-redesign-design.md` sits
at the repo root. It's Phase 11's own source design doc, already fully merged into
`traveler-wiki-build-plan.md`'s Phase 11 section. Deleting it needs Bobby's go-ahead (or his own
approval of the delete) since removing files is blocked by the auto-mode destructive-action guard.

## Do this next

1. Check whether the Phase 11 PR has been reviewed/merged. If merged, pull `master` and confirm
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
PR yourself, and do not push to `master` directly.

## Migrations

Any future schema change is blocked from being run by the agent against `APP_DATABASE_URL` directly
-- the auto-mode classifier treats a live-DB write (including `drizzle-kit migrate` and any raw SQL
equivalent) as a destructive-action risk, correctly. Propose the shape to Bobby first; he either
applies it by hand or it runs on deploy through the `vercel-build` script. Say so plainly rather than
quietly working around it.
