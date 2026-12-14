# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Phase 13 (the page redesign) is Bobby's current top priority, worked page by page per the design
doc's suggested order (full spec, page-by-page design, and global rules are in
`traveler-wiki-build-plan.md`'s Phase 13 section / the original design doc). Stage 1 (entity detail
page: `AiSidebar`, redesigned `SheetEditor`) is merged to `master`. Stage 2 (Writing screen mini-wiki
sidebar) is built on branch `claude/phase-13-writing-sidebar`, PR open, **not yet browser-verified**
-- this session had no `APP_DATABASE_URL`/`ANTHROPIC_API_KEY` to run the real app against real data.

**What stage 2 adds:** `/write/[code]` gets a resizable right-hand panel (`components/
mini-wiki-sidebar.tsx`, toggled by a "Wiki" button, dragged to resize) showing a live, editable
mini-wiki for any character/location -- same `Infobox`/`SheetEditor` components and save actions
the entity detail page uses, fetched by a new `lib/world/mini-wiki.ts` server action. The picker
(Command/Popover search) lists every linkable name, with a "Mentioned in this piece" group pulled
from codes already linked in the current writing.

**Before trusting stage 2 is done:** open `/write/[code]` on a real piece of writing with at least
one linked character/location, confirm the sidebar toggles open, the drag handle actually resizes
it, the picker's "Mentioned in this piece" group shows the right entries, picking one loads and
lets you edit a sheet answer that then shows up on that entity's own detail page too (same record,
not a copy).

## Do this next

Get stage 2's PR reviewed, verified in a browser, and merged. Then continue Phase 13's suggested
order: stage 3 (Story Builder + Interview Mode overhaul -- the biggest remaining piece, a wide
pop-out overlay replacing the current popup, AI-suggested answers, proactive "what if" pitches),
stage 4 (Master Timeline showing stories not events, plus the Stories table-of-contents page),
stage 5 (Ideas pinboard + the Items->Lore migration -- a real data-model change, decide the
migration path for existing `items` rows before touching schema), stage 6 (Home), stage 7
(Arc/Themes pages made useful), stage 8 (confirm no Manuscript route exists to remove -- it didn't,
as of this session, so stage 8 may already be moot). Confirm each stage with Bobby before starting
if anything in the design doc is ambiguous for that page -- don't invent scope it doesn't cover.

## Do not

Do not touch anything from Phase 0-12 (including the `story_themes` fix) -- all finished and
reconciled. Do not restart Phase 9. Do not call `lib/ai/` or any LLM from Phase 12's prediction
feature (hard rule 1). Do not touch the `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` Vercel env vars.
Do not push to `master` or merge any PR without Bobby's explicit go in that session. Do not delete
`components/ai-assist-bar.tsx` or `components/interview-box.tsx`'s old call sites without checking
nothing else still imports them (the Events page still uses `AiAssistBar` directly -- Phase 13
hasn't reached it yet). Do not reach for `react-resizable-panels` from npm for anything else in
this repo -- it is a same-named but unrelated tab-list package on this registry, not the resizable
split-pane library of that name; the hand-rolled drag in `mini-wiki-sidebar.tsx` is the pattern to
copy if another resizable panel is needed.

## Migrations

None pending. The eventual Items -> Lore move (stage 5) will need one; not started.
