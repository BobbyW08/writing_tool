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

Phase 11 (entity pages, interview-assisted creation, the Story board) and Phase 12 (predictive
inline word completion, `lib/studio/predict-index.ts` + a Lexical ghost-text plugin) are both
written up in `traveler-wiki-build-plan.md`, design-only, held until Bobby says go. Neither is in
scope for this task.

## Do this next: Phase 10, steps B1 to B7

Bobby added these on 2026-11-28. Full detail for each is in the "Phase 10: Backlog features and
fixes" section of `traveler-wiki-build-plan.md` (right after the Build order table). Work in this
order unless Bobby reorders them, on a branch, one commit per step:

1. **B1.** World tree drag-to-reparent likely does not save (`'parent'` vs `'parentId'` in
   `world-tree.tsx`). Reproduce in the browser first, then fix.
2. **B2.** More Story Builder AI helper chips: Loose ends and open promises, Ripple effects,
   Dialogue and character voice, Pacing and tension, Foreshadowing, What each character wants,
   What if it went wrong. Only "Ask AI anything" exists today.
3. **B3.** Relative timing links ("two years after the arrival"). Schema change: propose the shape
   to Bobby before generating a migration.
4. **B4.** Year field for locations on the Story Builder canvas. Migration: ask Bobby first.
5. **B5.** Era band background images on the timeline (`imageId` on `eras`). Migration: ask first.
6. **B6.** Drag to reorder beat cards on the story map board.
7. **B7.** Hide timeline sub-events until zoomed in.

Browser-verify each step, not just `tsc --noEmit` and `npm run build`. Check each item off in the
plan as it lands, and add a working-log entry for the session.

## Migrations

B3, B4 and B5 each need a schema change. The agent is blocked from running `drizzle-kit migrate`
against `APP_DATABASE_URL` itself; Bobby applies migrations by hand, or they apply on deploy through
the `vercel-build` script. Ask Bobby before generating any of them.

## Do not

Do not touch anything SB, S, UX, or AR1-to-AR8-related beyond what a B step needs. Do not restart
Phase 9. Do not build switchable themes or bulk change of type without being asked.
