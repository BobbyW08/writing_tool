// New app schema on APP_DATABASE_URL. Mirrors the Payload collections field for field.
// Shared columns are emitted by sharedCols() to keep them defined once.

import {
  pgTable, serial, text, integer, boolean, jsonb, timestamp, unique, index,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

// ─── Shared column helper ────────────────────────────────────────────────────
// Every world entry (characters, locations, items, cultures, factions, races,
// languages, lore), plus events, stories, writing and relationships, carries
// at least code/slug/name and the review fields.
function sharedCols() {
  return {
    id: serial('id').primaryKey(),
    code: text('code').unique().notNull(),
    slug: text('slug').unique().notNull(),
    name: text('name').notNull(),
    aliases: jsonb('aliases').$type<{ alias: string }[]>().default(sql`'[]'::jsonb`),
    summary: text('summary'),
    status: text('status').notNull().default('in_development'),
    gapPrompt: text('gap_prompt'),
    reviewNote: text('review_note'),
    tagIds: jsonb('tag_ids').$type<number[]>().default(sql`'[]'::jsonb`),
    sourceDocId: text('source_doc_id'),
    legacyId: text('legacy_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  }
}

// World entries also share: details rows, a body (Markdown), parentId, imageId.
function worldSharedCols() {
  return {
    ...sharedCols(),
    details: jsonb('details')
      .$type<{ label: string; value: string; inInfobox: boolean; id?: string }[]>()
      .default(sql`'[]'::jsonb`),
    body: text('body'),
    parentId: integer('parent_id'),
    imageId: integer('image_id'),
  }
}

// ─── World entry tables ───────────────────────────────────────────────────────

export const characters = pgTable('characters', {
  ...worldSharedCols(),
  role: text('role'),
  birthYear: integer('birth_year'),
  deathYear: integer('death_year'),
  birthplaceId: integer('birthplace_id'),
  raceId: integer('race_id'),
  cultureId: integer('culture_id'),
}, (t) => [
  index('characters_code_idx').on(t.code),
  index('characters_legacy_idx').on(t.legacyId),
  index('characters_parent_idx').on(t.parentId),
])

export const locations = pgTable('locations', {
  ...worldSharedCols(),
  kind: text('kind'),
  cultureId: integer('culture_id'),
  // Step B4: when the location was founded or came into existence. Nullable and optional, same as
  // cultures.foundedYear -- used only to place it on the Story Builder canvas's year axis.
  foundedYear: integer('founded_year'),
}, (t) => [
  index('locations_code_idx').on(t.code),
  index('locations_legacy_idx').on(t.legacyId),
  index('locations_parent_idx').on(t.parentId),
])

// Phase 13 Stage 5: the `items` world-entry table was retired -- the live table had 0 rows at
// migration time (confirmed directly against the production database before this table was
// dropped), so there was nothing to move. New items start on the Ideas pinboard instead (see
// itemIdeas below) and only become a real, coded record (a lore row, category = 'item') once
// graduated -- scripts/migrate-items-to-lore.ts remains for any stray I-coded row found later.
// CODE_PREFIX_CHARS in lib/codes.ts still includes 'I' so a historical I-code in old writing keeps
// resolving (hard rule 6) -- do not remove it even though no new I-codes are assigned.

export const cultures = pgTable('cultures', {
  ...worldSharedCols(),
  foundedYear: integer('founded_year'),
  endedYear: integer('ended_year'),
  homelandIds: jsonb('homeland_ids').$type<number[]>().default(sql`'[]'::jsonb`),
  cultureLanguageIds: jsonb('culture_language_ids').$type<number[]>().default(sql`'[]'::jsonb`),
}, (t) => [
  index('cultures_code_idx').on(t.code),
  index('cultures_legacy_idx').on(t.legacyId),
])

export const factions = pgTable('factions', {
  ...worldSharedCols(),
  kind: text('kind'),
  cultureId: integer('culture_id'),
  foundedYear: integer('founded_year'),
  endedYear: integer('ended_year'),
}, (t) => [
  index('factions_code_idx').on(t.code),
  index('factions_legacy_idx').on(t.legacyId),
])

export const races = pgTable('races', {
  ...worldSharedCols(),
}, (t) => [
  index('races_code_idx').on(t.code),
  index('races_legacy_idx').on(t.legacyId),
])

export const languages = pgTable('languages', {
  ...worldSharedCols(),
}, (t) => [
  index('languages_code_idx').on(t.code),
  index('languages_legacy_idx').on(t.legacyId),
])

export const lore = pgTable('lore', {
  ...worldSharedCols(),
  category: text('category'),
}, (t) => [
  index('lore_code_idx').on(t.code),
  index('lore_legacy_idx').on(t.legacyId),
])

// Phase 13 Stage 5: the Ideas pinboard's sticky notes. Deliberately pre-entity -- no code, no slug,
// not in the link index -- until promoteItemIdeaAction (lib/ideas/actions.ts) graduates one into a
// real lore row (category = 'item') via createEntityAction, the normal coded-record creation path.
// characterId/locationId/storyId are loose tags for the pinboard's filter, not FK-enforced, matching
// how the rest of this schema tracks cross-record references.
export const itemIdeas = pgTable('item_ideas', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  note: text('note'),
  characterId: integer('character_id'),
  locationId: integer('location_id'),
  storyId: integer('story_id'),
  state: text('state').notNull().default('idea'), // idea | promoted
  promotedToLoreId: integer('promoted_to_lore_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('item_ideas_story_idx').on(t.storyId),
])

// ─── Events ──────────────────────────────────────────────────────────────────

export const events = pgTable('events', {
  ...sharedCols(),
  details: jsonb('details')
    .$type<{ label: string; value: string; inInfobox: boolean; id?: string }[]>()
    .default(sql`'[]'::jsonb`),
  body: text('body'),
  parentId: integer('parent_id'),
  imageId: integer('image_id'),
  startYear: integer('start_year'),
  endYear: integer('end_year'),
  yearLabel: text('year_label'),
  sortOrder: integer('sort_order').default(0),
  locationId: integer('location_id'),
  whatHappened: text('what_happened'),
  whyItHappened: text('why_it_happened'),
  whatItCaused: text('what_it_caused'),
  whatWasLearned: text('what_was_learned'),
  // New, step W2: timeline rendering.
  eventType: text('event_type'), // celestial | political | battle | discovery | death | birth | journey | other
  importance: text('importance').notNull().default('normal'), // minor | normal | important
  lane: integer('lane').notNull().default(0), // 0-10, parallel timeline lanes
  // New, step AR: set by the user, never inferred. Coverage view flags events with neither.
  scope: text('scope'), // large | small | null
}, (t) => [
  index('events_code_idx').on(t.code),
  index('events_start_year_idx').on(t.startYear),
  index('events_legacy_idx').on(t.legacyId),
])

// ─── Eras (new, step W2, code Y) ──────────────────────────────────────────────
// A span of years on the timeline. parentId lets an age sit inside an era.

export const eras = pgTable('eras', {
  ...worldSharedCols(),
  startYear: integer('start_year'),
  endYear: integer('end_year'),
  yearLabel: text('year_label'),
  color: text('color'),
  kind: text('kind').notNull().default('era'), // era | age | period
}, (t) => [
  index('eras_code_idx').on(t.code),
  index('eras_parent_idx').on(t.parentId),
])

// Many-to-many: events involve world entries (characters/locations/items/etc.)
export const eventInvolves = pgTable('event_involves', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
}, (t) => [
  unique().on(t.eventId, t.entryCollection, t.entryId),
  index('event_involves_event_idx').on(t.eventId),
  index('event_involves_entry_idx').on(t.entryCollection, t.entryId),
])

// Many-to-many: an event's `pins` field (step W4) — the map pins showing where it happened. Always
// map-pins, so (unlike eventInvolves) this is a plain two-column join, not entryCollection/entryId.
export const eventPins = pgTable('event_pins', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').notNull(),
  mapPinId: integer('map_pin_id').notNull(),
}, (t) => [
  unique().on(t.eventId, t.mapPinId),
  index('event_pins_event_idx').on(t.eventId),
  index('event_pins_pin_idx').on(t.mapPinId),
])

// ─── Stories ─────────────────────────────────────────────────────────────────

export const stories = pgTable('stories', {
  ...sharedCols(),
  body: text('body'),
  imageId: integer('image_id'),
  stage: text('stage').default('idea'),
  format: text('format'),
  era: text('era'),
  startYear: integer('start_year'),
  endYear: integer('end_year'),
  yearLabel: text('year_label'),
  floating: boolean('floating').default(false),
  catalogNumber: integer('catalog_number'),
  // Plot outline answers live here as `sheet:` rows, the same way the character sheet does.
  details: jsonb('details')
    .$type<{ label: string; value: string; inInfobox: boolean; id?: string }[]>()
    .default(sql`'[]'::jsonb`),
}, (t) => [
  index('stories_code_idx').on(t.code),
  index('stories_legacy_idx').on(t.legacyId),
])

export const storyInvolves = pgTable('story_involves', {
  id: serial('id').primaryKey(),
  storyId: integer('story_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
}, (t) => [
  unique().on(t.storyId, t.entryCollection, t.entryId),
])

export const storyDramatizes = pgTable('story_dramatizes', {
  id: serial('id').primaryKey(),
  storyId: integer('story_id').notNull(),
  eventId: integer('event_id').notNull(),
}, (t) => [
  unique().on(t.storyId, t.eventId),
])

// ─── Beats (new, step S5, code B) ────────────────────────────────────────────
// A planned story beat on the Story Builder's lane view. Becomes an event only when Bobby
// promotes it (promotedToEventId); until then it is plan, not canon, and never appears on the
// timeline. involves mirrors eventInvolves (hard rule 5: never flatten it).

export const beats = pgTable('beats', {
  ...worldSharedCols(),
  // Nullable since step SB3: a box typed straight onto the Story Builder canvas starts as a loose
  // beat with no story. Dragging it onto another beat (step SB5, merging) is what assigns a storyId --
  // a story is a group of connected beats, not a container you have to create first.
  storyId: integer('story_id'),
  order: integer('order').notNull().default(0),
  startYear: integer('start_year'),
  yearLabel: text('year_label'),
  state: text('state').notNull().default('idea'), // idea | planned | promoted
  promotedToEventId: integer('promoted_to_event_id'),
  // Step BD2: which stage of the story's chosen plot structure (PLOT_TEMPLATES in
  // lib/sheets/templates.ts) this beat sits in on the board, e.g. "Ordinary world", "Climax". Null
  // until it's dropped into a column -- a beat with no stage simply hasn't been placed on the board
  // yet, distinct from `state` (idea | planned | promoted), which tracks promotion, not position.
  stage: text('stage'),
}, (t) => [
  index('beats_code_idx').on(t.code),
  index('beats_story_idx').on(t.storyId),
])

export const beatInvolves = pgTable('beat_involves', {
  id: serial('id').primaryKey(),
  beatId: integer('beat_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
}, (t) => [
  unique().on(t.beatId, t.entryCollection, t.entryId),
  index('beat_involves_beat_idx').on(t.beatId),
  index('beat_involves_entry_idx').on(t.entryCollection, t.entryId),
])

// ─── Story architecture (step AR: arcs, themes and motifs; codes V and Z) ────
// See traveler-wiki-build-plan.md "Story architecture (step AR)". Era, arc and story are all rows
// in one `arcs` tree (the `scale` column), reusing the generic `parentId` hierarchy every other
// world type already has (hard rule 15's "parent" link extractor is generic, not per-collection).
// A motif is a `lore` entry with `category = 'motif'` (traced through the existing event
// `involves` links), so it needs no table of its own. Arcs and themes use worldSharedCols, not the
// plan's original slug-only draft, so they get a real code: the plan specified their edges go in
// the link index (hard rule 14), which is built entirely on codes, not slugs (decided with Bobby
// 2026-11-28).

export const arcs = pgTable('arcs', {
  ...worldSharedCols(),
  scale: text('scale').notNull().default('arc'), // era | arc | story
  claim: text('claim'),
  sortOrder: integer('sort_order').default(0),
}, (t) => [
  index('arcs_code_idx').on(t.code),
  index('arcs_parent_idx').on(t.parentId),
])

export const themes = pgTable('themes', {
  ...worldSharedCols(),
  question: text('question'),
  strand: text('strand').notNull().default('custom'), // development | decency | pressure | custom
  inverseThemeId: integer('inverse_theme_id'), // set on both rows of a pair; null for pressure themes
}, (t) => [
  index('themes_code_idx').on(t.code),
])

// Many-to-many: an event's role in an arc's claim.
export const eventArcs = pgTable('event_arcs', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').notNull(),
  arcId: integer('arc_id').notNull(),
  role: text('role').notNull().default('setup'), // setup | pressure | choice | cost | echo | turn
}, (t) => [
  unique().on(t.eventId, t.arcId),
  index('event_arcs_event_idx').on(t.eventId),
  index('event_arcs_arc_idx').on(t.arcId),
])

// Many-to-many: which side of a theme's question an arc argues.
export const arcThemes = pgTable('arc_themes', {
  id: serial('id').primaryKey(),
  arcId: integer('arc_id').notNull(),
  themeId: integer('theme_id').notNull(),
  stance: text('stance').notNull().default('expresses'), // expresses | inverts | unresolved
}, (t) => [
  unique().on(t.arcId, t.themeId),
  index('arc_themes_arc_idx').on(t.arcId),
  index('arc_themes_theme_idx').on(t.themeId),
])

// Many-to-many: which side of a theme's question an event's beat argues.
export const eventThemes = pgTable('event_themes', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').notNull(),
  themeId: integer('theme_id').notNull(),
  polarity: text('polarity').notNull().default('expresses'), // expresses | inverts | unresolved
}, (t) => [
  unique().on(t.eventId, t.themeId),
  index('event_themes_event_idx').on(t.eventId),
  index('event_themes_theme_idx').on(t.themeId),
])

// Step EN4: which themes a story carries, same shape as arc_themes.
export const storyThemes = pgTable('story_themes', {
  id: serial('id').primaryKey(),
  storyId: integer('story_id').notNull(),
  themeId: integer('theme_id').notNull(),
  stance: text('stance').notNull().default('expresses'), // expresses | inverts | unresolved
}, (t) => [
  unique().on(t.storyId, t.themeId),
  index('story_themes_story_idx').on(t.storyId),
  index('story_themes_theme_idx').on(t.themeId),
])

// ─── Writing ─────────────────────────────────────────────────────────────────

export const writing = pgTable('writing', {
  id: serial('id').primaryKey(),
  code: text('code').unique().notNull(),
  slug: text('slug').unique().notNull(),
  name: text('name').notNull(),
  canonState: text('canon_state').notNull().default('draft'),
  kind: text('kind').default('snippet'),
  storyId: integer('story_id'),
  order: integer('order').default(0),
  startYear: integer('start_year'),
  text: text('text'),
  plainText: text('plain_text'),
  tagIds: jsonb('tag_ids').$type<number[]>().default(sql`'[]'::jsonb`),
  reviewNote: text('review_note'),
  sourceDocId: text('source_doc_id'),
  legacyId: text('legacy_id'),
  // Continuity check status (step S7 / Phase 4). checkStatus: unchecked | checking | checked | failed.
  checkStatus: text('check_status').default('unchecked'),
  checkStartedAt: timestamp('check_started_at', { withTimezone: true }),
  checkedAt: timestamp('checked_at', { withTimezone: true }),
  checkNotes: text('check_notes'),
  checkError: text('check_error'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('writing_code_idx').on(t.code),
  index('writing_story_idx').on(t.storyId),
])

export const writingMentions = pgTable('writing_mentions', {
  id: serial('id').primaryKey(),
  writingId: integer('writing_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
}, (t) => [
  unique().on(t.writingId, t.entryCollection, t.entryId),
])

// ─── Relationships ────────────────────────────────────────────────────────────

export const relationships = pgTable('relationships', {
  id: serial('id').primaryKey(),
  code: text('code').unique().notNull(),
  fromCollection: text('from_collection').notNull(),
  fromId: integer('from_id').notNull(),
  fromCode: text('from_code').notNull(),
  toCollection: text('to_collection').notNull(),
  toId: integer('to_id').notNull(),
  toCode: text('to_code').notNull(),
  type: text('type').notNull().default('related_to'),
  notes: text('notes'),
  startYear: integer('start_year'),
  endYear: integer('end_year'),
  // Relative timing for a `follows` relationship: how many years after `toCode` that `fromCode` occurs.
  offsetYears: integer('offset_years'),
  title: text('title'),
  tagIds: jsonb('tag_ids').$type<number[]>().default(sql`'[]'::jsonb`),
  reviewNote: text('review_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('relationships_from_code_idx').on(t.fromCode),
  index('relationships_to_code_idx').on(t.toCode),
  index('relationships_code_idx').on(t.code),
])

// ─── Link index (derived, step G1) ───────────────────────────────────────────
// One row per connection between two coded records. Rebuilt from the records by
// lib/graph/sync.ts on every write; never edited by hand and never canon itself.
// `key` is deterministic (source:ownerCode:type:fieldName:fromCode:toCode) so a
// resync of the same state is a no-op. See traveler-wiki-build-plan.md "Link index".

export const links = pgTable('links', {
  id: serial('id').primaryKey(),
  key: text('key').unique().notNull(),
  fromCode: text('from_code').notNull(),
  fromCollection: text('from_collection').notNull(),
  toCode: text('to_code').notNull(),
  toCollection: text('to_collection').notNull(),
  source: text('source').notNull(), // relationship | field | parent | text | pin
  type: text('type').notNull(), // X relationship type value, or field name (involves, parent, mentions...)
  fieldName: text('field_name'), // where inside the owner, e.g. details.Origin, text, whatHappened
  ownerCode: text('owner_code').notNull(), // the record that holds the relationship/field/text
  directed: boolean('directed').notNull().default(true),
  startYear: integer('start_year'),
  endYear: integer('end_year'),
  broken: boolean('broken').notNull().default(false), // the target no longer exists
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('links_owner_idx').on(t.ownerCode),
  index('links_from_idx').on(t.fromCode),
  index('links_to_idx').on(t.toCode),
  index('links_broken_idx').on(t.broken),
])

// ─── Code history ─────────────────────────────────────────────────────────────

// When an entry moves to another type it gets a new code. The old code is kept here and always
// points at the current code, so text, bookmarks and old links that still use it keep resolving.
export const codeHistory = pgTable('code_history', {
  id: serial('id').primaryKey(),
  oldCode: text('old_code').unique().notNull(),
  newCode: text('new_code').notNull(),
  movedAt: timestamp('moved_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('code_history_new_idx').on(t.newCode),
])

// ─── Tags ─────────────────────────────────────────────────────────────────────

export const tags = pgTable('tags', {
  id: serial('id').primaryKey(),
  code: text('code').unique().notNull(),
  name: text('name').unique().notNull(),
  description: text('description'),
  builtIn: boolean('built_in').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Media ────────────────────────────────────────────────────────────────────

export const media = pgTable('media', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  mimeType: text('mime_type'),
  filesize: integer('filesize'),
  width: integer('width'),
  height: integer('height'),
  alt: text('alt'),
  url: text('url'),
  sizes: jsonb('sizes').$type<Record<string, { url: string; width: number; height: number }>>()
    .default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Timeline settings (new, global, step W2) ────────────────────────────────
// One row, id fixed at 1. Read/created with an upsert, same pattern as counters.

export const timelineSettings = pgTable('timeline_settings', {
  id: integer('id').primaryKey(),
  scaleMode: text('scale_mode').notNull().default('to_scale'), // to_scale | in_sequence
  gaps: jsonb('gaps')
    .$type<{ fromYear: number; toYear: number; collapsedTo: number; label: string }[]>()
    .default(sql`'[]'::jsonb`),
  defaultZoomStart: integer('default_zoom_start'),
  defaultZoomEnd: integer('default_zoom_end'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Counters ─────────────────────────────────────────────────────────────────
// One row per code prefix. next is the next number to assign.
// Updated atomically with INSERT ... ON CONFLICT DO UPDATE.

export const counters = pgTable('counters', {
  id: serial('id').primaryKey(),
  prefix: text('prefix').unique().notNull(),
  next: integer('next').notNull().default(1),
})

// ─── Continuity (Phase 4, the continuity check port) ─────────────────────────
// One flag per finding the continuity check raises, or per automatic change it already made.
// kind: conflict | possible_change (decisions, wait for Bobby) | new_record | new_detail
// (updates, already applied with his own words, shown with Undo). status: open | resolved.
// choice (once resolved): keep_canon | update_canon | both_true | changed_over_time |
// decide_later | acknowledged | undone. See traveler-wiki-build-plan.md, S7
// and CLAUDE.md hard rule 1.

export const continuity = pgTable('continuity', {
  id: serial('id').primaryKey(),
  code: text('code').unique().notNull(),
  writingId: integer('writing_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
  kind: text('kind').notNull(),
  fieldLabel: text('field_label').notNull(),
  existingExcerpt: text('existing_excerpt'),
  newQuote: text('new_quote').notNull(),
  explanation: text('explanation'),
  status: text('status').notNull().default('open'),
  choice: text('choice'),
  reason: text('reason'),
  context: text('context'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('continuity_writing_idx').on(t.writingId),
  index('continuity_entry_idx').on(t.entryCollection, t.entryId),
  index('continuity_status_idx').on(t.status),
])

// Every change a piece of writing or a decision made to a world entry's field: where each
// canon fact came from. action: created | added | updated | both_true | changed_over_time | undone.
export const continuityHistory = pgTable('continuity_history', {
  id: serial('id').primaryKey(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
  fieldLabel: text('field_label').notNull(),
  action: text('action').notNull(),
  oldValue: text('old_value'),
  newValue: text('new_value'),
  writingId: integer('writing_id'),
  flagId: integer('flag_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('continuity_history_entry_idx').on(t.entryCollection, t.entryId),
])

// A detail in a piece of writing that already matches canon. Logged quietly, no notification.
export const continuityConfirmations = pgTable('continuity_confirmations', {
  id: serial('id').primaryKey(),
  writingId: integer('writing_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
  fieldLabel: text('field_label').notNull(),
  quote: text('quote').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('continuity_confirmations_writing_idx').on(t.writingId),
])

// ─── Maps and pins (step W3) ──────────────────────────────────────────────────
// Coordinates on a pin are pixels on the map's baseImage, origin at the top left (hard rule 16).
// Never screen positions or zoom-dependent values.

export const maps = pgTable('maps', {
  ...worldSharedCols(),
  kind: text('kind').notNull().default('world'), // world | region | city | building | diagram | other
  baseImageId: integer('base_image_id'),
  imageWidth: integer('image_width'),
  imageHeight: integer('image_height'),
  layers: jsonb('layers')
    .$type<{ name: string; imageId: number; opacity: number; defaultVisible: boolean; order: number }[]>()
    .default(sql`'[]'::jsonb`),
  pinGroups: jsonb('pin_groups')
    .$type<{ name: string; color: string; defaultVisible: boolean }[]>()
    .default(sql`'[]'::jsonb`),
  minZoom: integer('min_zoom'),
  maxZoom: integer('max_zoom'),
  startView: jsonb('start_view').$type<{ x: number; y: number; zoom: number } | null>(),
  locationId: integer('location_id'),
  yearFrom: integer('year_from'),
  yearTo: integer('year_to'),
}, (t) => [
  index('maps_code_idx').on(t.code),
  index('maps_parent_idx').on(t.parentId),
  index('maps_location_idx').on(t.locationId),
])

export const mapPins = pgTable('map_pins', {
  ...sharedCols(),
  mapId: integer('map_id').notNull(),
  shape: text('shape').notNull().default('pin'), // pin | label | line | circle | polygon
  // Nullable, not NOT NULL: createMapPinAction (lib/world/actions.ts) creates the row first via
  // the generic createEntityAction, which strips non-primitive fields, then sets geometry in an
  // immediate follow-up call — so it is briefly absent between those two statements.
  geometry: jsonb('geometry').$type<unknown>(),
  icon: text('icon'),
  color: text('color'),
  group: text('group'), // a name in the owning map's pinGroups
  layer: text('layer'), // a name in the owning map's layers; empty means all layers
  behavior: text('behavior').notNull().default('popup'), // popup | open_entry | open_map | none
  opensMapId: integer('opens_map_id'),
  yearFrom: integer('year_from'),
  yearTo: integer('year_to'),
}, (t) => [
  index('map_pins_code_idx').on(t.code),
  index('map_pins_map_idx').on(t.mapId),
])

// Many-to-many: a pin's popup lists any number of entries.
export const mapPinLinks = pgTable('map_pin_links', {
  id: serial('id').primaryKey(),
  mapPinId: integer('map_pin_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
}, (t) => [
  unique().on(t.mapPinId, t.entryCollection, t.entryId),
  index('map_pin_links_pin_idx').on(t.mapPinId),
  index('map_pin_links_entry_idx').on(t.entryCollection, t.entryId),
])

// ─── Chronicles (step W4) ──────────────────────────────────────────────────────
// A timeline paired with maps. Selecting an event moves the map to that event's pin (switching
// maps if the pin is on a different one); with no pin, mapPeriods picks the map for that year.

export const chronicles = pgTable('chronicles', {
  ...worldSharedCols(),
  mapPeriods: jsonb('map_periods')
    .$type<{ mapId: number; fromYear: number | null; toYear: number | null; isDefault: boolean }[]>()
    .default(sql`'[]'::jsonb`),
  eraIds: jsonb('era_ids').$type<number[]>().default(sql`'[]'::jsonb`),
  // A saved view filter, not canon — same spirit as a board's Query (never link-indexed).
  filter: jsonb('filter')
    .$type<{ collections: string[]; tagIds: number[]; involvesCodes: string[] }>()
    .default(sql`'{"collections":[],"tagIds":[],"involvesCodes":[]}'::jsonb`),
  startYear: integer('start_year'),
  endYear: integer('end_year'),
}, (t) => [
  index('chronicles_code_idx').on(t.code),
  index('chronicles_parent_idx').on(t.parentId),
])

// A board never creates edges in the link index — it only draws them (saved node maps, trees, the
// story map, and whiteboards over the same canvas). See traveler-wiki-build-plan.md "boards".
export const boards = pgTable('boards', {
  ...worldSharedCols(),
  kind: text('kind').notNull().default('node_map'), // node_map | content_tree | family_tree | causal_tree | story_map | whiteboard | story_canvas
  rootCodes: jsonb('root_codes').$type<string[]>().default(sql`'[]'::jsonb`),
  query: jsonb('query')
    .$type<{ collections: string[]; relationshipTypes: string[]; sources: string[]; direction: 'out' | 'in' | 'both'; depth: number; yearFrom: number | null; yearTo: number | null }>()
    .default(sql`'{"collections":[],"relationshipTypes":[],"sources":[],"direction":"both","depth":2,"yearFrom":null,"yearTo":null}'::jsonb`),
  layoutMode: text('layout_mode').notNull().default('auto_tree'), // auto_tree | auto_force | manual
  nodePositions: jsonb('node_positions')
    .$type<Record<string, { x: number; y: number; collapsed?: boolean; pinned?: boolean }>>()
    .default(sql`'{}'::jsonb`),
  // Opaque JSON owned by the whiteboard library (tldraw's store snapshot). Only meaningful when kind = 'whiteboard'.
  scene: jsonb('scene').$type<unknown>(),
  viewport: jsonb('viewport').$type<{ x: number; y: number; zoom: number } | null>(),
}, (t) => [
  index('boards_code_idx').on(t.code),
  index('boards_parent_idx').on(t.parentId),
])

// An interactive table (step W6) — a magic system's tiers, a ruler list, anything tabular. A cell
// can hold an ID code, which renders as a link and is indexed as a text mention (see TEXT_FIELDS'
// 'rows' kind in lib/graph/extract.ts) — never a separate relationship or join row.
export const tables = pgTable('tables', {
  ...worldSharedCols(),
  columns: jsonb('columns')
    .$type<{ key: string; label: string; type: 'text' | 'number' | 'date' | 'link' | 'tag'; width: number | null }[]>()
    .default(sql`'[]'::jsonb`),
  rows: jsonb('rows').$type<Record<string, string>[]>().default(sql`'[]'::jsonb`),
}, (t) => [
  index('tables_code_idx').on(t.code),
  index('tables_parent_idx').on(t.parentId),
])

// An ordered set of events and entries, typed as age, chapter or custom (step Phase 7). `items`
// is the ordered list of codes -- array order is the compile order, same spirit as `tables.rows`.
// A compilation never creates link-index edges itself -- it only orders existing records, same as
// a board only draws them (see traveler-wiki-build-plan.md "boards").
export const compilations = pgTable('compilations', {
  ...worldSharedCols(),
  kind: text('kind').notNull().default('custom'), // age | chapter | custom
  items: jsonb('items').$type<string[]>().default(sql`'[]'::jsonb`),
}, (t) => [
  index('compilations_code_idx').on(t.code),
  index('compilations_parent_idx').on(t.parentId),
])

// ─── AI layer (step S4) ───────────────────────────────────────────────────────
// All AI calls go through lib/ai/. Nothing here is canon by itself (hard rule 1): an ai_proposals
// row only reaches a record's real field through the Accept and Reject inbox, via the same write
// functions as everything else (lib/world/actions.ts), which keep the link index and tags in sync.

// Which Claude model each AI task uses. One row per task key, upserted on first read like
// timeline_settings, so a fresh database always has a working default.
export const aiSettings = pgTable('ai_settings', {
  id: serial('id').primaryKey(),
  task: text('task').unique().notNull(), // quick_suggestions | deep_suggestions
  model: text('model').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// One AI suggestion, pending Bobby's decision in the Accept and Reject inbox. kind says what
// accepting it does: field (set a column), detail (add/replace a details row), beat (create a
// beats row, step S5). targetCode is null for a proposed new beat with no record yet.
export const aiProposals = pgTable('ai_proposals', {
  id: serial('id').primaryKey(),
  task: text('task').notNull(),
  targetCollection: text('target_collection'),
  targetId: integer('target_id'),
  targetCode: text('target_code'),
  kind: text('kind').notNull(), // field | detail | beat
  fieldLabel: text('field_label'), // details label, field name, or section name shown in the tray
  proposedValue: jsonb('proposed_value').$type<unknown>().notNull(),
  model: text('model').notNull(),
  state: text('state').notNull().default('pending'), // pending | accepted | rejected
  contextCodes: jsonb('context_codes').$type<string[]>().default(sql`'[]'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
}, (t) => [
  index('ai_proposals_state_idx').on(t.state),
  index('ai_proposals_target_idx').on(t.targetCollection, t.targetId),
])

// One checkable fact found in a piece of writing, tied to the record and field it depends on
// (step S7). Metadata, not canon: nothing here is read as the record's own value, only as a
// trace of what a piece of writing claimed and in what state (Draft or Canon) it claimed it.
// sourceCanonState is the writing's canonState at the moment of the check that produced this row,
// which is how "Draft never spreads" (O7) stays checkable after the fact.
export const claims = pgTable('claims', {
  id: serial('id').primaryKey(),
  writingId: integer('writing_id').notNull(),
  entryCollection: text('entry_collection').notNull(),
  entryId: integer('entry_id').notNull(),
  fieldLabel: text('field_label').notNull(),
  quote: text('quote').notNull(),
  impliedValue: text('implied_value').notNull(),
  sourceCanonState: text('source_canon_state').notNull(),
  kind: text('kind').notNull(), // match | new_detail | new_record | conflict | possible_change
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('claims_entry_idx').on(t.entryCollection, t.entryId),
  index('claims_writing_idx').on(t.writingId),
])

// The prompts menu (step S6). One row per question. group is the topic heading shown in the menu
// (for example "Presentation", "Origins"). detailLabel is the details row an answer is written
// into, whether answered by hand or accepted from an AI proposal.
export const promptSets = pgTable('prompt_sets', {
  id: serial('id').primaryKey(),
  collection: text('collection').notNull(),
  group: text('group').notNull(),
  label: text('label').notNull(),
  question: text('question').notNull(),
  detailLabel: text('detail_label').notNull(),
  order: integer('order').notNull().default(0),
  active: boolean('active').notNull().default(true),
}, (t) => [
  index('prompt_sets_collection_idx').on(t.collection),
])

// ─── Cultures join tables (kept as denorm columns in world tables, not separate) ─

// cultures.homelands and cultures.languages are many-to-many.
// Stored inline as JSONB arrays to keep queries simple (small sets).
// The culture row carries cultureHomelands and cultureLanguages as id arrays.
// This deviates from separate join tables intentionally: each culture has at most
// a handful of homelands/languages, never queried in isolation.
