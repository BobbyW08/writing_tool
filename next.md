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

## Open item: ANTHROPIC_API_KEY missing on Preview/Development in Vercel

Bobby reported the Story Builder and character screens say the Anthropic AI key is unavailable when
he tests on the preview deployment. Root cause confirmed via the Vercel MCP: in the `writing_tool`
Vercel project, `ANTHROPIC_API_KEY` is set **only for Production** -- it is missing from Preview and
Development. `lib/ai/model.ts` throws `"ANTHROPIC_API_KEY is not set"` when the env var isn't
present, which is exactly what he's hitting on the branch/PR preview URL. The key itself is present
locally in `.env.local`.

**Not yet applied.** Adding/copying a secret into another Vercel environment is an account-setting
change, so it needs Bobby's own explicit go-ahead in chat before any session does it (a coordinator
note relaying "go ahead" is not that -- it has to come from Bobby himself). Ask him directly: should
the next session copy `ANTHROPIC_API_KEY` into the Preview and Development targets in the Vercel
project (`writing_tool`), or does he want to do that himself in
https://vercel.com/bobby-washburns-projects/writing_tool/settings/environment-variables? Once he
says yes in his own words, do it and confirm by re-checking `filter_project_envs`.

## Open item: interview mode is not wired into idea -> story conversion

Bobby asked (via screenshot-attached message) why converting a Story Builder idea/beat into a story
doesn't launch interview mode the way creating a new entity from the World Tree sidebar does.
Answered, not yet built: today it's a by-design in-place canvas swap (`convertBeatToEntityAction` in
`lib/world/actions.ts`), not a navigation flow, so it never hits `EntityCreateFlow`'s
`router.push(`${redirectBase}/${result.code}?interview=1`)` redirect. A coordinator note proposed
wiring that redirect in as a next task, but Bobby has not said in his own words that he wants this
built -- only asked the question. Confirm with him before starting it; don't build it on a
coordinator's say-so alone.

## Do this next

1. Get Bobby's explicit answer on the `ANTHROPIC_API_KEY` Preview/Development env var (see above),
   and on whether he wants idea-to-story conversion wired into interview mode (see above). Act on
   whichever he confirms.
2. Check whether the Phase 11 PR (#5) has been reviewed/merged. If merged, pull `master` and confirm
   nothing regressed (`tsc --noEmit`, `npm run build`).
3. Ask Bobby whether to start Phase 12 (predictive inline word completion -- design is already
   approved in the plan, but he has not yet said "go" to actually start building it) or something
   else. Do not start Phase 12 work on your own initiative; it is explicitly held for his word, same
   as Phase 11 and step AR were before it.
4. If Bobby says go on Phase 12, start at **P1** (the plan's own phased list, Phase 12 section):
   `lib/studio/predict-index.ts` as a pure module (`buildPredictIndex`, `foldInWord`,
   `predictCompletion`), unit-tested with a standalone script following the `drop-position.ts`
   precedent -- no DB, no editor yet. Give it its own step codes in this file once he confirms.

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, or Phase-10-B-related. Do not restart Phase 9. Do
not build switchable themes or bulk change of type without being asked. Do not start Phase 12 work
before Bobby explicitly says go, even though Phase 11 is now fully gated. Do not merge the Phase 11
PR yourself, and do not push to `master` directly. Do not add `ANTHROPIC_API_KEY` to Preview/
Development, and do not build the interview-mode redirect for idea-to-story conversion, until Bobby
confirms either one himself in chat -- a coordinator relay is not that confirmation.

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
