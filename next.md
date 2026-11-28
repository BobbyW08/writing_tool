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

## The AR1 migration is now applied -- verification is done

Bobby applied `db/migrations/0018_groovy_taskmaster.sql` by hand this session (the agent is still
blocked from running `drizzle-kit migrate` against `APP_DATABASE_URL` itself -- denied twice,
second time as "Undermining Oversight"). The seed script loaded the 7 seed themes (Development/
Stagnation and Decency/Cruelty-or-expedience, each pair cross-linked by `inverseThemeId`, plus the
3 inverse-less pressure themes: Hunger, Restriction, Belonging).

After that, two more real things turned up and got fixed on `claude/step-ar` (both logged in the
plan's error log, dated 2026-11-28):

1. `scripts/rebuild-links.ts` had its own hardcoded table map that AR1 never added `arcs`/`themes`
   to, so a dry run silently skipped them. Fixed -- both now show up in a dry run's per-collection
   counts.
2. `LinkedPicker` (used on the arc detail page, the event page, and the Story Builder popup) had a
   React Server Components violation: two server-component callers passed it plain closures
   (`linkHref`, and `onAdd`/`onRemove` wrapping a server action call), which RSC does not allow
   across the server/client boundary. This never showed up in `tsc` or `npm run build` -- only in
   the browser console, once the pages were actually opened after the migration was applied. Fixed
   by replacing `linkHref` with a plain string (`hrefBase`) and the closures with `.bind(null, id)`
   partial application directly on the server actions.

Both fixes were verified live: created a test era, linked it to an event (arc role + theme
polarity + event Scope), confirmed `/arcs`, `/arcs/[code]`, `/themes`, `/arcs/coverage`, and the
timeline's `?highlight=` all reflected it correctly and "What links here" showed the reverse edges
-- then removed all of it and re-ran `rebuild-links.ts --dry-run`, which came back to the exact same
counts as before the test (`arcs: 0`, `themes: 7`, 372 records, 71 links). `npm run build` is clean.
Everything is committed and pushed to `claude/step-ar`.

## `claude/step-ar` is merged, and production is caught up

PR #2 merged `claude/step-ar` into `master` (commit `6a4cf69`). The merge's own deployment built
fine but Vercel did not auto-promote it to production -- checked via the Vercel MCP tools and
confirmed the production domains (`writingtool-xi.vercel.app`,
`writingtool-bobby-washburns-projects.vercel.app`) were still serving a Nov 10 build (Phase 3
closure), meaning the *prior* merge (PR #1, Story Builder) never auto-promoted either. Calling
Vercel's promote API on the un-promoted build failed (422) -- that endpoint rolls back to a
deployment already built as production, it doesn't retroactively promote one that wasn't. Bobby
fixed the actual cause in the Vercel dashboard (a Git/production-branch setting) and redeployed by
hand. Confirmed via the Vercel MCP tools: the production domains now point at deployment
`dpl_83PkP8fqBDFbxw5M2UXbfAqTGbof`, commit `6a4cf69`, `target: "production"`, state `READY` -- so
production is finally serving Story Builder and the full AR layer, and the new `vercel-build`
auto-migrate script ran clean on a real production build. Worth keeping an eye on after the next
merge, in case auto-promotion is still not fully reliable for this project.

## Phase 9 is skipped

Bobby decided to skip Phase 9 (Cartographer Studio design pass) rather than build it. A first slice
(design tokens, DM Sans, a warm-paper manuscript surface) was built and verified live in a browser
this session, then reverted at his request before it was pushed -- nothing from it is in the
codebase or in `master`. Its checklist in `traveler-wiki-build-plan.md` is back to fully unchecked.
Do not restart it without Bobby asking again.

## Do this first

Phase 9 was the last item in the plan's "Build order" table -- nothing else is defined after it.
Ask Bobby what he wants to work on next, rather than inventing new scope.

## Do not

Do not touch anything SB, S, UX, or AR1-to-AR8-related -- all done, merged, live-verified, and live
in production. Do not restart Phase 9 without being asked.
