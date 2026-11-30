# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Everything through Phase 10 (B1-B7) and Phase 11 (Track A `EN1-EN7` and Track B `BD1-BD4`) is built
and browser-verified. Phase 10 is merged and live (PR #4). Phase 11 is on PR #5
(`https://github.com/BobbyW08/writing_tool/pull/5`), open against `master`, not yet merged -- not to
be merged by the agent. Full detail for both is in `traveler-wiki-build-plan.md`.

Phase 9 (Cartographer Studio design) is **skipped** at Bobby's request. Nothing from it is in the
codebase. Do not restart it without Bobby asking.

**Phase 12 (predictive inline word completion) is done, P1 through P6 plus Gate P12, on branch
`claude/phase-12`, cut from `origin/master`.** Bobby approved it 2026-11-30 ("ok read and start
next.md until you complete phase 12") and it was built straight through in that same session. Full
detail, including the two bugs found and fixed during P5's browser verification, is in the "Phase
12" section of `traveler-wiki-build-plan.md` (its "Steps" checklist, and the "Session 2026-11-30:
Phase 12 complete" working-log entry). Not yet done: no PR has been opened for `claude/phase-12` --
not done without Bobby asking, same as every other branch in this project.

In brief, what Phase 12 shipped:
- `lib/studio/predict-index.ts`: a pure, corpus-only n-gram model (`buildPredictIndex`,
  `foldInWord`, `predictCompletion`, `predictNextWord`), TDD'd in `scripts/test-predict-index.ts`
  (`npm run test:predict-index`).
- `lib/studio/predict-actions.ts`: `buildPredictIndexAction()`, assembling Bobby's own corpus
  server-side (never anyone else's writing, never an LLM call -- hard rule 1 applies to this
  feature end to end, by design, not just in v1).
- `app/(app)/write/[code]/editor.tsx`'s new `PredictPlugin` and `lib/studio/ghost-node.ts`'s
  `GhostTextNode`: inline ghost-text completion (mid-word) and whole-word prediction (on a word
  boundary, from the bigram alone), committed only on Tab or space, folded into the live session
  index immediately, a known entity name always commits as a real `MentionNode` link.
- All verified live with Playwright (25 browser checks across three scripts, using invented words
  throughout so the checks prove the feature's own logic rather than coincidentally matching
  Bobby's real corpus).

## Do this next

Nothing is approved to start yet. Phase 12 is the last thing Bobby asked for, and it's done. Wait
for Bobby's next instruction -- do not pick the next build-order item on your own initiative, and do
not open a PR for `claude/phase-12` without being asked.

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, Phase-10-, EN-, BD- or Phase-12-related -- those are
finished. Do not restart Phase 9. Do not call `lib/ai/` or any LLM from Phase 12's prediction feature,
in either the mid-word or word-boundary path (hard rule 1) -- this was the one non-negotiable
constraint Bobby reconfirmed when approving the design, and it stays non-negotiable for any future
work that touches this feature too.

## Migrations

None pending. Phase 12 needed no schema change (no new table, no new column).
