# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## What happened in the session right before this one

SB1 to SB8 merged to `master` via PR #1 (Bobby had me open it for review, then asked to merge it).
Bobby then said go on step AR (arcs, themes, motifs -- held since it was decided 2026-11-12).

Built AR1 (schema, codes, migration, link index wiring) on a new branch, `claude/step-ar` -- not on
`master`, since `master` auto-deploys to Vercel and this change is not safe to deploy yet (see
below). Full detail is in the AR1 checklist entry in `traveler-wiki-build-plan.md`'s "Story
architecture" section. Short version: `arcs` and `themes` got real codes (`V`/`Z`), not the plan's
original slug-only draft -- confirmed with Bobby, since the plan already says their edges go in the
link index, which is built entirely on codes. Motifs needed no new schema at all (a motif is just a
`lore` entry with `category = 'motif'`, already a normal linkable collection). `tsc --noEmit` and
`npm run build` are both clean.

## Blocker: the migration is not applied yet

`drizzle-kit migrate` against `APP_DATABASE_URL` was denied outright by the auto-mode classifier
(same as the `compilations` table back in step P0 -- no prompt, just a flat denial). The migration
file is generated and reviewed: `db/migrations/0018_groovy_taskmaster.sql`, purely additive (five
new tables -- `arcs`, `themes`, `event_arcs`, `arc_themes`, `event_themes` -- plus one new nullable
column, `events.scope`). It has NOT been run against the real database.

This matters more than a normal pending migration: once this branch's code ships, every event save
unconditionally queries `event_arcs` and `event_themes` (mirroring how `event_involves` already
works), so if `claude/step-ar` reached `master` before the migration is applied, every event save in
production would start failing immediately.

**Bobby, by hand (PowerShell, `C:\dev\writing_tool`, branch `claude/step-ar` checked out):**
```
node --env-file=.env.local node_modules/drizzle-kit/bin.cjs migrate --config=drizzle.app.config.ts
```
Then run the seed script once, to load the five seed themes (Development/Stagnation,
Decency/Cruelty-or-expedience, and the three inverse-less pressure themes: Hunger, Restriction,
Belonging):
```
npx tsx --env-file=.env.local scripts/seed-themes.ts
```

## Do this first, once the migration is confirmed applied

1. Run `scripts/rebuild-links.ts` as a dry run and confirm it doesn't error and the counts make
   sense (it was not run this session, for the same reason the migration wasn't).
2. Start **AR2**: the Arcs index and tree view (era, arc, story nested and collapsible, with Add new
   at each level). See the "Story architecture" section's checklist (AR2 to AR8) and its "Frontend"
   spec text for the full detail on every remaining step.

## Do not

Do not touch anything SB, S, or UX-related -- all closed and merged. Do not start AR2 (or any other
AR frontend step) before the migration above is confirmed applied -- the arcs/themes tables will not
exist yet and every query against them will fail. Do not merge `claude/step-ar` into `master` until
the migration is applied and at least AR1's own backend plumbing has been exercised against the real
database once (create an arc, create a theme, confirm `rebuild-links.ts` includes their edges).
