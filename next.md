# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

As of this session (2026-12-06), `master` carries Phases 0-10, Phase 11 (Track A `EN1-EN7`/Gate EN
and Track B `BD1-BD4`/Gate BD, merged via PR #5), and PR #6 (World Tree moved into the left sidebar,
collapsible sections, creation order). This session additionally merged in PR #3 (pinning AI calls
directly to Anthropic's API, see "Resolved this session" below) and Phase 12 (predictive inline word
completion, `P1`-`P6`/Gate P12, previously on branch `claude/phase-12`) on a local integration branch,
verified clean (`tsc --noEmit`, `npm run build`), and pushed/opened for merge -- see "Do this next"
for the exact state of that merge, since pushing directly to `master` is blocked for the agent by the
auto-mode destructive-action guard the same way a live-DB write is.

**Known gap in Phase 11, found this session, not yet fixed:** EN4 added the `story_themes` table
(migration `0020_fair_romulus.sql`, applied live) so a story could carry its own theme(s) independent
of its arc -- this was Bobby's own ask, resolved 2026-11-28 (see the Phase 11 section's Track A
narrative-devices paragraph). But no code anywhere reads or writes `story_themes`: no action sets a
row, no query reads one, no UI surfaces it, and it has no sync into the link index (`lib/graph/
sync.ts` has dedicated functions for `arc_themes`/`event_themes` but nothing for `story_themes`).
EN4 was checked off done on the strength of the schema/migration alone. The table exists and is safe,
but the feature Bobby asked for isn't actually usable yet. Flagged for Bobby's call on when to build
the missing action/UI/link-sync (same shape as `setArcThemeAction`/`syncArcThemeLinks`).

**Resolved this session: PR #3, AI calls silently routing through Vercel's Gateway.** `lib/ai/
model.ts` and `lib/continuity/analyze.ts` called `@ai-sdk/anthropic`'s `anthropic` export directly,
which reads `ANTHROPIC_BASE_URL` from the environment -- so a machine-wide `ANTHROPIC_BASE_URL`
(e.g. one set up to route Claude Code through Vercel's AI Gateway) silently won over `.env.local`
and sent the app's own AI calls to the Gateway instead of Anthropic directly. New `lib/ai/
provider.ts` pins a single Anthropic provider to `https://api.anthropic.com/v1` and exports
`checkAnthropicKey()` (fails with a plain message if the key isn't an `sk-ant-` Console key, instead
of a cryptic 401). `model.ts` and `analyze.ts` now both use it. This PR had sat open since
2026-11-28, through all of Phase 10, step AR, Phase 11 and Phase 12, without being merged or
mentioned in any doc -- found and reconciled only in this session's audit.

Four Story Builder/Timeline UX fixes also landed on `claude/phase-11` on 2026-11-30 before it merged
(year-label overlap at low zoom via `lib/year-step.ts`, Story Builder box not moving after an
off-canvas edit, coarse "Jump to year"/±100-year timeline navigation, and a case-sensitive "Sero"
name-search bug fixed with `ilike`), plus a global "+ Create" entry point
(`components/create-picker.tsx`) added to the left nav after PR #5 was open -- all already reflected
in `traveler-wiki-build-plan.md`'s Phase 11 working-log entries, carried forward unchanged by this
merge.

## Do this next

1. **Confirm the integration merge.** This session built a local branch combining `origin/master`
   (Phases 0-11 plus PR #6) with PR #3's fix and `claude/phase-12`'s code -- clean merge, no code
   conflicts (only `next.md`/the plan needed manual reconciliation, done in this commit). `tsc
   --noEmit` and `npm run build` both clean. Pushing this to `master` and merging PR #3 needs Bobby's
   explicit action (or an explicit permission grant) since the auto-mode guard blocks the agent from
   writing to `master` directly or merging a PR itself. Check whether that merge has gone through; if
   not, it's still waiting on Bobby.
2. **Decide on the `story_themes` gap** above: build the missing action/query/UI/link-sync now, or
   leave it logged as a known gap for later. Do not build it without Bobby saying which.
3. Once both of the above are settled, ask Bobby what's next -- nothing past Phase 12 is approved to
   start. Do not pick the next build-order item on your own initiative.

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, Phase-10-, EN-, BD- or Phase-12-related -- those are
finished (except the `story_themes` gap called out above). Do not restart Phase 9. Do not call
`lib/ai/` or any LLM from Phase 12's prediction feature, in either the mid-word or word-boundary path
(hard rule 1) -- this is non-negotiable for any future work touching that feature. Do not touch the
`ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` Vercel env vars -- Bobby handles Vercel himself. Do not push
to `master` or merge any PR without Bobby's explicit go, even when he's asked for it in the same
session -- the auto-mode guard enforces this regardless, so surface the request rather than retrying
around it.

## Still outstanding (lower priority, flagged previously)

A stray file `2026-11-28-entity-redesign-design.md` may still sit at the repo root on some branches.
It's Phase 11's own source design doc, already fully merged into `traveler-wiki-build-plan.md`'s
Phase 11 section. Deleting it needs Bobby's go-ahead since removing files is blocked by the auto-mode
destructive-action guard. (Checked this session: it is not present on the integration branch.)

## Migrations

None pending beyond migration `0020_fair_romulus.sql`, already confirmed applied live (see Phase 11
in the plan). Any future schema change is blocked from being run by the agent against
`APP_DATABASE_URL` directly -- propose the shape to Bobby first; he either applies it by hand or it
runs on deploy through the `vercel-build` script.
