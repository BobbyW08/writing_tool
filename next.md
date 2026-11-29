# Next task

This file holds the instructions for the next task, in line with `traveler-wiki-build-plan.md` and
the rules in `CLAUDE.md`. Do only what is written here. At the end of every session, replace this
file with the instructions for whatever comes after. The repo keeps exactly three instruction files:
`CLAUDE.md`, `next.md` and `traveler-wiki-build-plan.md`.

## Where things stand

Everything through Phase 10 (B1-B7, the 2026-11-28 backlog) is built, merged to `master` (PR #4,
commit `d2d4993`) and live in production, confirmed via a clean Vercel production build. Gate B is
checked off. The `__drizzle_migrations` tracking gap left open by B4/0019 was already resolved
before that deploy ran (by an action outside this session) -- one harmless duplicate bookkeeping row
remains in the table, noted in the plan, not touched further.

The CRLF/LF line-ending cleanup is also done: `.gitattributes` pins text files to LF, the working
tree is renormalized, `master` is clean.

Phase 9 (Cartographer Studio design) is **skipped** at Bobby's request. Nothing from it is in the
codebase. Do not restart it without Bobby asking.

**Phase 11 is now stepped and approved by Bobby (2026-11-29).** Full detail for both tracks is in
the "Phase 11" section of `traveler-wiki-build-plan.md` (merged from Bobby's design doc
`2026-11-28-entity-redesign-design.md`), including the step checklist under Phase 11's
"### Steps" heading -- check items off there as they're finished, same as AR1-AR8 and SB1-SB8.

Phase 12 (predictive inline word completion) is designed and Bobby has answered its open questions,
but it is still **not started** and comes after Phase 11 -- do not begin it unless Bobby reorders.

## Do this next: build Phase 11, both tracks

Work both tracks of Phase 11. They are independent (different pages, no shared files besides the
unchanged `WorldTreeAside` sidebar), so either order is fine; default to Track A first since it's
larger, but switch to Track B at any point if it makes sense to. Browser-verify each step with
Playwright (standing instruction: Playwright for front-end testing, not Claude-in-Chrome) before
checking it off, and check it off in the plan's Phase 11 "### Steps" list as you go.

### Track A -- `EN` (entity pages, archetypes, interview mode)

- **EN1. Archetype/kind select + template variant wiring.** Constrain `characters.role` and
  `locations.kind` (today free text, unused) to a known set in the UI (a select, not free text).
  Use the chosen value to pick a template variant in `lib/sheets/templates.ts` -- add variants to
  the existing template engine, do not build a second one (hard rule 10). Manual-entry only; don't
  build interview mode (EN5) or the full page layout redesign (EN2) yet. Only needs a first
  archetype or two working per collection -- EN3 writes out the full catalog.
- **EN2. Page layout redesign.** Quick-facts strip at the top, archetype/kind badge next to the
  title, icon + one-line hint under each sheet question (our own wording), inline
  add-question/add-group/add-attribute controls (writing into the existing `details` free-attribute
  mechanism `EntityFieldsEditor` already has), a hide (x) on every question (new column or a
  `hiddenSheetKeys` array in `details` -- pick whichever fits the existing JSON shape best, this was
  explicitly left to the builder). Answers under keys a newly-chosen template doesn't use move to an
  "Other answers" fold, never vanish. The AI assist bar stays, gains the interview entry point
  (wired up properly in EN5/EN6).
- **EN3. Template catalog.** Write every archetype template listed in the plan's "Template catalog"
  paragraph: characters (Protagonist, Antihero, Antagonist, Villain, Mentor, Confidant, Supporting
  Character, Very Important Person, both Proust Questionnaires), locations (Planet, Continent,
  Country, City, Locale, Biome, Landform, Landmark), cultures/races/languages/events (Culture,
  Species, Language, Historical Event), factions (Government, Business/Institution), items (Armor,
  Weapon), lore (Magic, Religion, Technology, Time, Food, Flora, Fauna, Sport, Trade,
  Transportation). A "Quick take" section (Goal; Want vs. Need; the Lie they believe; one-line
  Wound; voice notes; three mannerisms; two contradictions; one recurring image) sits at the top of
  every character template. All wording original (hard rule 17) -- only category names are borrowed.
- **EN4. Narrative devices + Theme's deeper prompts + `story_themes` migration.** Conflict, Stakes &
  Consequences, Foreshadowing and Trope become new Lore (K) entries with `kind` set to the device
  type and their own sheet template -- no schema change for these, Lore already models this well.
  Theme gets Reedsy's deeper prompts (subtheme, statement of purpose, how it threads through
  plot/conflict/character/symbol) as sheet-style detail questions on the existing `themes` table --
  no new Lore entry for Theme. Separately, add the new `story_themes` join table (`storyId`,
  `themeId`, `stance`), same shape as `arc_themes`/`event_themes`: **propose the exact
  column/migration shape to Bobby before generating it** (see "Migrations" below), don't generate or
  apply it speculatively ahead of actually needing it in this step.
- **EN5. Interview mode.** New `interview` `AiTask`: a free-write box ("Tell me about them/it in
  your own words") on entity creation feeds it, reading the free-write plus the chosen template's
  questions, proposing a batch (`detail`/`field` kind, same shape as today's proposals) into the
  record's pending list -- reviewed and accepted/rejected one at a time, never bulk-applied (hard
  rule 1). Draws wording from new curated, our-own-words controlled-vocabulary tables (traits,
  wounds, motivations -- exact shape left to the builder: new small lookup tables, seeded once,
  editable later). If the template has sections the free-write didn't touch, the AI asks short
  follow-up questions (our own wording) for just those gaps; answering one produces another small
  proposal batch.
- **EN6. "Add new entity" flow wired end to end.** "+ Add" (or "Change type") first asks for an
  archetype/kind, then **Interview or Manual**. Manual is today's flow unchanged. The record is real
  the moment it's created, with whatever's been accepted so far -- Bobby can stop at any point.
  Whether this is a modal, drawer, or full page is left to the builder -- fit whatever `new/page.tsx`
  pattern the collection already has.
- **EN7. Browser verification across archetypes + interview flow.** Confirm archetype selection,
  template switching (and that answers under unused keys fold instead of vanishing), the hide (x)
  control, inline add-question/group/attribute, and a full interview-mode pass (free-write ->
  proposals -> accept/reject -> follow-up questions for gaps) on at least one character and one
  non-character archetype.
- **Gate EN:** every step above browser-verified, `tsc --noEmit` and `npm run build` clean.

### Track B -- `BD` (the Story page as a board)

- **BD1. Board layout.** `/stories/[code]` keeps the World Tree on the left; the main panel becomes
  a board with one column per stage of the chosen plot structure (reusing `PLOT_TEMPLATES` -- Three
  Acts, Five Stages, Hero's Journey, Character-Driven Hero's Journey), each stage holding its beats
  as cards (reusing `beats` and `story-beats-lane.tsx`'s data, re-laid-out as a board instead of a
  single lane), under the existing `boards` (D) mechanism -- no new board type. Opening a card is
  the existing Story Builder box-popup experience.
- **BD2. Drag-to-change-stage.** Dragging a card between columns changes the beat's stage/order,
  never its underlying year (hard rule 3/18 -- a drag never carries two meanings at once).
- **BD3. Story lock + overlap detection.** Reuse `stories.status` (`in_development`/`locked`) and
  the existing "Locked (canon)" badge/button pattern entity pages already show -- no new column. Add
  a new read-only query (`lib/stories.ts` or a sibling) that, for a given story, finds every other
  story whose year range overlaps it and shares at least one character via `storyInvolves`; surface
  it as a small badge/panel on the board (e.g. "Sero is also in S14, years 15-18"), linking to that
  story. Most meaningful once a story is locked, since an idea-stage story's years are usually still
  provisional.
- **BD4. Browser verification.** Confirm the board renders each `PLOT_TEMPLATES` stage as a column,
  drag-to-change-stage updates stage/order without touching year, locking a story shows the badge,
  and the overlap panel correctly finds/links an overlapping story sharing a character.
- **Gate BD:** every step above browser-verified, `tsc --noEmit` and `npm run build` clean.

## Migrations

Any schema change (Phase 11's `story_themes` table in EN4, or anything Phase 12 turns out to need)
is blocked from being run by the agent against `APP_DATABASE_URL` directly -- the auto-mode
classifier treats `drizzle-kit migrate` as a destructive-DB-action risk. Propose the shape to Bobby
first; he either applies it by hand or it runs on deploy through the `vercel-build` script. If a
migration is additive-only and gets blocked the same way, say so plainly rather than quietly working
around it with a direct SQL `ALTER TABLE` -- and if a migration does end up applied outside
`drizzle-kit migrate`, flag that `__drizzle_migrations` is now out of sync rather than silently
"fixing" it without asking (this happened once already, see the Gate B note above and the plan's
working log for 2026-11-29).

## Do not

Do not touch anything SB-, S-, UX-, AR1-to-AR8-, or Phase-10-B-related beyond what Phase 11 needs to
build on top of it. Do not restart Phase 9. Do not build switchable themes or bulk change of type
without being asked. Do not start Phase 12 work before Phase 11 unless Bobby says to reorder. Do not
build a second template engine alongside `lib/sheets/templates.ts` for the archetype system. The AI
never writes a sheet field directly -- interview mode only ever proposes into the existing
`ai_proposals` queue (hard rule 1). Several things are explicitly left to the builder throughout
both tracks above (hidden-question key storage, exact question wording, controlled-vocabulary table
shapes, the Reedsy-inspired visual tokens, modal/drawer/page for "Add new entity") -- use judgment,
follow existing patterns, don't ask Bobby to decide things the plan already left open.
