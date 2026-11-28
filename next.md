# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## What happened in the session right before this one

Step AR is now fully built: AR1 (schema/codes/migration/link index, prior session) through AR8
(frontend) are all done on branch `claude/step-ar`. Full detail is in each step's own checklist
entry in `traveler-wiki-build-plan.md`'s "Story architecture" section and that session's working-log
entry ("SB merged, step AR authorized, AR1 to AR8 built"). Short version of what's new to use:

- `/arcs` -- the eras/arcs/stories tree, drag to reparent, "+ Add" at any level, a Coverage link.
- `/arcs/[code]` -- an arc's claim, parent/children, linked themes with stance, its events in order.
- `/arcs/coverage` -- flags only: orphan events/stories, eras missing a large or small event, arcs
  with no claim, themes missing an inverse/events/arcs.
- `/themes` -- every theme beside its inverse, each with a question, strand, a "pair with" picker,
  a polarity-colored timeline strip, and its linked arcs/events.
- An event's own page now has a Scope select (large/small) and Arc/Theme pickers (role/polarity).
- A `lore` entry with `category = 'motif'` gets a "Motif trace" section (every event it's in,
  grouped by era and arc).
- The master timeline's `?highlight=<code>` already understands arc (`V`) and theme (`Z`) codes now.
- The AI context builder adds an arc's claim, parent chain and themes when an event or story it's
  building context for belongs to one.
- The Story Builder popup's "Themes and arc" question (hidden since step SB6) is live: it bulk-
  applies an arc/theme to every event the story currently dramatizes, since arc/theme links attach
  to events only, never to a story directly (hard rule 22).

Also closed Phase 8's last open item: a new `vercel-build` script in `package.json` runs
`drizzle-kit migrate` before `next build`, so Vercel auto-applies pending migrations on every
deploy. Bobby chose this explicitly (asked first, given it removes the human checkpoint that denied
this session's own migration twice). `npm run build` is untouched -- it's still plain `next build`
and never touches the live database. Also fixed `db:generate`/`db:migrate`/`db:studio` in
`package.json`, which were missing `--config=drizzle.app.config.ts` (drizzle-kit's default config
filename is different from this repo's).

`tsc --noEmit` and `npm run build` are both clean. Everything above is committed on `claude/step-ar`
and pushed, but **not merged to `master`** -- see the blocker below.

## Blocker: the AR1 migration is still not applied

Unchanged from the prior session. `drizzle-kit migrate` against `APP_DATABASE_URL` was denied
outright by the auto-mode classifier twice this session (the second time specifically as
"Undermining Oversight," which explicitly warns against routing around it through another tool --
so the Neon MCP tools were not tried either). The migration file is generated and reviewed:
`db/migrations/0018_groovy_taskmaster.sql`, purely additive (`arcs`, `themes`, `event_arcs`,
`arc_themes`, `event_themes` tables, plus the nullable `events.scope` column). It has NOT been run
against the real database.

This matters more than a normal pending migration: every event save now unconditionally queries
`event_arcs` and `event_themes` (mirroring how `event_involves` already works), so if
`claude/step-ar` reached `master` before the migration is applied, every event save in production
would start failing immediately. The new `vercel-build` script makes this safer going forward (once
this branch is merged, future deploys apply pending migrations automatically) but does not help for
*this* merge, since the migration needs to be applied before or as part of getting this branch onto
`master` in the first place.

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
(Both `db:migrate` and `scripts/seed-themes.ts` also now work via the plain `npm run db:migrate`
command, now that its missing `--config` flag is fixed -- either form is fine.)

## Do this first, once the migration is confirmed applied

1. Run `scripts/rebuild-links.ts` as a dry run and confirm it doesn't error and the counts make
   sense (it was not run this session, for the same reason the migration wasn't).
2. Live-verify a slice of AR2 to AR8 against the real database: create an era/arc/story in the
   `/arcs` tree, link an event to an arc and a theme, pair two themes on `/themes`, and confirm
   `/arcs/coverage` and the master timeline's `?highlight=` both reflect it.
3. Once that's clean, open a PR for `claude/step-ar` and merge it to `master` (same pattern as PR #1
   for Story Builder) -- this is the first deploy that exercises the new `vercel-build` script too,
   so watch that Vercel build log once to confirm the migration step runs and succeeds.
4. Start Phase 9 (Cartographer Studio design pass) -- see its own checklist section in the plan, and
   read its "Before starting" list first.

## Do not

Do not touch anything SB, S, UX, or AR1-to-AR8-related -- all done. Do not merge `claude/step-ar`
into `master` until the migration is confirmed applied and at least a slice of AR2 to AR8 has been
exercised against the real database (step 2 above). Do not start Phase 9 before that merge.
