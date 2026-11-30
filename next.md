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

**Phase 12 (predictive inline word completion) is approved by Bobby (2026-11-30, "ok read and start
next.md until you complete phase 12") and underway on branch `claude/phase-12`, cut from
`origin/master`** (not stacked on the unmerged `claude/phase-11`, since Phase 12 has no code
dependency on it). Full design is in the "Phase 12" section of `traveler-wiki-build-plan.md`.
Step codes, matching that section's "Phased implementation plan":

- **P1 (done).** Pure prediction module, TDD'd against the `drop-position.ts` precedent.
  `lib/studio/predict-index.ts`: `buildPredictIndex(texts, entityNames)`, `foldInWord(index,
  prevWord, word)`, `predictCompletion(index, prefix, prevWord)`. Shares the `WORD` tokenizer
  (now exported) with `lib/studio/name-index.ts`. `scripts/test-predict-index.ts` (`npm run
  test:predict-index`) all passing, `tsc --noEmit` clean.
- **P2 (next).** Server action + corpus assembly. A `buildPredictIndexAction()` (or similarly named
  server action, in a new `lib/studio/predict-actions.ts` or alongside it) pulls plain, JSON-safe
  text -- `writing.plainText`, every entity table's `summary`/`body`/`details[].value`, the
  event-specific free-text fields (`whatHappened`/`whyItHappened`/`whatItCaused`/`whatWasLearned`),
  and every name/alias -- and returns `{ texts: string[], entityNames: string[] }`. Mirror
  `listLinkableNames()` in `lib/studio/name-actions.ts`: the client calls
  `buildPredictIndex(texts, entityNames)` itself (same pattern `editor.tsx` already uses for
  `nameIndex` via `buildIndex`), so no Map/Set ever crosses the server action boundary.
- **P3.** Lexical integration in `app/(app)/write/[code]/editor.tsx`. New `GhostTextNode` (plain
  `TextNode` subclass, same decorator-free sibling pattern `MentionNode` proves -- muted
  `writing-ghost` class, `isToken()`/non-selectable, replaced wholesale on every keystroke, never
  mutated in place) plus a matching entry in `proseTransformers()`'s text-match transformer list
  whose `export()` returns `''` for a `GhostTextNode` so ghost text can never leak into saved
  Markdown (verified against `@lexical/markdown`'s own export walk: an empty-string `export()`
  result is `!= null` and is pushed as-is, skipping the plain-text fallback). A `PredictPlugin`
  recomputes the ghost suggestion after each relevant update (tagged so its own ghost-insert
  updates don't recurse), intercepts `KEY_TAB_COMMAND`/space to commit, clears on Backspace or
  prefix mismatch, and commits a completed entity name as a `MentionNode` via
  `$createMentionNode`, never as plain text.
- **P4.** In-session learning: `PredictPlugin` calls `foldInWord` on every committed word so
  Bobby's own session vocabulary becomes predictable immediately, per Bobby's 2026-11-29 decision.
- **P5.** Browser verification with Playwright (now installed globally -- standing instruction is
  Playwright over Claude-in-Chrome). Reproduce Bobby's worked example (`Sero awoke to the loudest `
  then `n`), confirm the ghost completion appears, Tab/space commits it, Backspace/a mismatching
  keystroke clears it, and a completed known entity name links as a `MentionNode` rather than
  landing as plain text.
- **P6 ("phase 2" in the design, approved as part of this same effort).** Next-word prediction on
  word boundaries (after a space), reusing the same `bigram` map and `PredictPlugin` -- no new data
  source, no new model, never touching `lib/ai/` (hard rule 1 applies to both v1 and v2 of this
  feature; Phase 12 never calls the AI layer at all).
- **Gate P12:** every step above browser-verified, `tsc --noEmit` and `npm run build` clean.

## Do this next

Continue at P2 (P1 is done, see above). Browser-verify each of P3/P5 with Playwright before checking
it off, and check items off in the plan's Phase 12 section as you go.

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, Phase-10-, EN- or BD-related -- those are finished.
Do not restart Phase 9. Do not call `lib/ai/` or any LLM from anywhere in Phase 12, in either P1-P5
or the P6 extension (hard rule 1) -- this is the one non-negotiable constraint Bobby reconfirmed
when approving the design. Do not auto-insert a completion anywhere except as ghost text the user
explicitly commits with Tab or space; nothing from this feature writes to a record field on its own.
Do not build a second Lexical autocomplete mechanism alongside `NameLinkPlugin` -- reuse its shared
tokenizer and word-under-caret approach, don't duplicate it (hard rule 10).

## Migrations

Phase 12 is not expected to need a schema change (no new table, no new column). If it turns out to,
propose the exact shape to Bobby before generating a migration -- migrations are blocked from being
run by the agent directly against `APP_DATABASE_URL` (the auto-mode classifier treats `drizzle-kit
migrate` as a destructive-DB-action risk); he either applies it by hand or it runs on deploy through
the `vercel-build` script.
