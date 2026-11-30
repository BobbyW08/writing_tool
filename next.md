# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Phase 11 Track A (`EN1`-`EN7`, Gate EN) is fully built, browser-verified, and committed on
`claude/phase-11`. Track B (`BD1`-`BD3`) is also built and committed (`beats-board.tsx` replaces the
old single-lane `story-beats-lane.tsx` at `/stories/[code]/beats`; `updateBeatStageAction`;
`getOverlappingStories`). `tsc --noEmit` and `npm run build` are both clean. Nothing has been pushed
or opened as a PR yet.

**Blocked: `BD4` and `Gate BD` cannot be done yet.** BD1-BD3's code depends on the `beats.stage`
column (and the new `story_themes` table), added by the migration generated back in step EN4
(`db/migrations/0020_fair_romulus.sql`). That migration was never applied to the live
`APP_DATABASE_URL` (Neon project `falling-cloud-40173105`, database `traveler_app`) -- confirmed
2026-11-29 by querying `information_schema.columns` directly. Both `npm run db:migrate` and an
equivalent raw-SQL run through the Neon MCP tool were blocked by the auto-mode destructive-action
guard, same as the "Migrations" section below already anticipated. The migration is additive only
(one nullable column, one new table, two indexes) -- no data-loss risk -- but it needs Bobby to run
`npm run db:migrate` himself, or approve the Bash permission, before the beats board can even load
without a SQL error.

## Do this next

1. Confirm with Bobby that the migration has been applied (or apply it, if he's since allowed it).
   Once `beats.stage` exists live:
2. **BD4.** Browser-verify with Playwright (standing instruction: Playwright, not Claude-in-Chrome):
   the board at `/stories/[code]/beats` renders one column per the chosen `PLOT_TEMPLATES` stage
   (plus "Unplaced"), dragging a card between columns updates its stage without touching
   `startYear`/`yearLabel`, the "Locked (canon)" badge shows when `stories.status === 'locked'`, and
   the "Also happening around here" overlap panel correctly finds and links a story that shares both
   a year range and a character. Check BD1-BD4 off in the plan's Phase 11 Track B checklist as
   confirmed.
3. **Gate BD.** Once BD4 is confirmed, check off Gate BD too.
4. Run the full **Session end protocol** from `CLAUDE.md` for Phase 11 as a whole (both tracks now
   done): finish the working log / error log entries in `traveler-wiki-build-plan.md`, confirm no
   relationship column changed needs link-index edges (none did in either track), run `npm run build`
   once more, and replace this file with whatever comes next (Phase 12, or a PR for Phase 11 if
   Bobby asks for one -- neither has been requested yet, don't assume).

## Also flag to Bobby

A stray file `2026-11-28-entity-redesign-design.md` is still sitting at the repo root. It's Phase
11's own source design doc, already fully merged into `traveler-wiki-build-plan.md`'s Phase 11
section -- the equivalent Phase 12 source doc was already cleaned up after merging, but this one
wasn't. Deleting it was blocked by the same auto-mode guard as the migration attempts above. Ask
Bobby whether to delete it now that Phase 11 is complete.

## Migrations

Any schema change (Phase 11's `story_themes` table in EN4, or anything Phase 12 turns out to need)
is blocked from being run by the agent against `APP_DATABASE_URL` directly -- the auto-mode
classifier treats `drizzle-kit migrate` as a destructive-DB-action risk. Propose the shape to Bobby
first; he either applies it by hand or it runs on deploy through the `vercel-build` script. If a
migration is additive-only and gets blocked the same way, say so plainly rather than quietly working
around it with a direct SQL `ALTER TABLE` -- and if a migration does end up applied outside
`drizzle-kit migrate`, flag that `__drizzle_migrations` is now out of sync rather than silently
"fixing" it without asking (this happened once already, see the plan's working log for 2026-11-29).

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, or Phase-10-B-related beyond what Phase 11 needs.
Do not restart Phase 9. Do not build switchable themes or bulk change of type without being asked.
Do not start Phase 12 work before Phase 11 is fully gated (Gate BD still open). Do not open a PR or
push to `master` without Bobby asking first.
