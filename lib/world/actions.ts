'use server'

import { revalidatePath } from 'next/cache'
import { eq, or, and, inArray } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { assignNextCode, slugify } from '@/db/codes'
import { PREFIX_TO_SLUG } from '@/lib/codes'
import { SHEET_ROW_PREFIX } from '@/lib/sheets/templates'
import { HIDDEN_KEYS_ROW_ID, hiddenSheetKeys } from '@/lib/sheets/answers'
import { syncLinksForRecord, removeRecordLinks, isLinkRelevantField } from '@/lib/graph/sync'
import { getUnkTagId, getMiniWikiEntry, type MiniWikiEntry } from '@/lib/world/queries'
import { changedReplacedFields } from '@/lib/continuity/backward'
import { flagStaleClaims } from '@/lib/continuity/backward-check'

// ─── Table map ───────────────────────────────────────────────────────────────
type AnyTable = typeof schema.characters

const WORLD_TABLE_MAP: Record<string, AnyTable> = {
  characters: schema.characters as unknown as AnyTable,
  locations: schema.locations as unknown as AnyTable,
  items: schema.items as unknown as AnyTable,
  cultures: schema.cultures as unknown as AnyTable,
  factions: schema.factions as unknown as AnyTable,
  races: schema.races as unknown as AnyTable,
  languages: schema.languages as unknown as AnyTable,
  lore: schema.lore as unknown as AnyTable,
  eras: schema.eras as unknown as AnyTable,
  maps: schema.maps as unknown as AnyTable,
  'map-pins': schema.mapPins as unknown as AnyTable,
  chronicles: schema.chronicles as unknown as AnyTable,
  boards: schema.boards as unknown as AnyTable,
  tables: schema.tables as unknown as AnyTable,
  compilations: schema.compilations as unknown as AnyTable,
  beats: schema.beats as unknown as AnyTable,
  arcs: schema.arcs as unknown as AnyTable,
  themes: schema.themes as unknown as AnyTable,
  relationships: schema.relationships as unknown as AnyTable,
}

// Mirrors ENTITY_YEAR_FIELD in components/story-builder-canvas.tsx: the one field per collection
// that decides where that entity's box sits on the Story Builder canvas.
const CANVAS_YEAR_FIELD: Record<string, string> = {
  events: 'startYear',
  stories: 'startYear',
  items: 'createdYear',
  locations: 'foundedYear',
}

function getTable(collection: string) {
  if (collection === 'events') return schema.events as unknown as AnyTable
  if (collection === 'stories') return schema.stories as unknown as AnyTable
  if (collection === 'writing') return schema.writing as unknown as AnyTable
  return WORLD_TABLE_MAP[collection] ?? null
}

// ─── updateEventYearAction ────────────────────────────────────────────────────
export async function updateEventYearAction(id: string, year: number) {
  await appDb.update(schema.events)
    .set({ startYear: Math.round(year), updatedAt: new Date() })
    .where(eq(schema.events.id, Number(id)))
  await checkEventLabelMismatch(Number(id))
  revalidatePath('/timeline')
}

// ─── updateEventLaneAction ────────────────────────────────────────────────────
export async function updateEventLaneAction(id: string, lane: number) {
  await appDb.update(schema.events)
    .set({ lane: Math.max(0, Math.min(10, Math.round(lane))), updatedAt: new Date() })
    .where(eq(schema.events.id, Number(id)))
  revalidatePath('/timeline')
}

// ─── updateTimelineSettingsAction ─────────────────────────────────────────────
// timeline_settings is a singleton global (id fixed at 1), not a coded collection, so it gets
// its own small upsert rather than going through getTable()/createEntityAction.
export async function updateTimelineSettingsAction(
  data: Partial<{
    scaleMode: 'to_scale' | 'in_sequence'
    gaps: { fromYear: number; toYear: number; collapsedTo: number; label: string }[]
    defaultZoomStart: number | null
    defaultZoomEnd: number | null
  }>
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.timelineSettings)
      .values({ id: 1, ...data, updatedAt: new Date() })
      .onConflictDoUpdate({ target: schema.timelineSettings.id, set: { ...data, updatedAt: new Date() } })
    revalidatePath('/timeline')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── Era actions ──────────────────────────────────────────────────────────────
// Thin wrappers so the Timeline page's era panel doesn't need to know createEntityAction's
// generic collection-string signature. Eras use the same generic CRUD as the world collections
// (getTable('eras') is wired above) — no bespoke table logic needed.
export async function createEraAction(data: {
  name: string
  startYear: number | null
  endYear: number | null
  yearLabel: string | null
  color: string | null
  kind: string
  parentId: number | null
}): Promise<{ id: number; code?: string; error?: string }> {
  return createEntityAction('eras', data)
}

export async function updateEraAction(
  id: number,
  data: Partial<{
    name: string
    startYear: number | null
    endYear: number | null
    yearLabel: string | null
    color: string | null
    kind: string
    parentId: number | null
  }>
): Promise<{ ok: boolean; error?: string }> {
  for (const [field, value] of Object.entries(data)) {
    const res = await updateFieldAction('eras', id, field, value)
    if (!res.ok) return res
  }
  return { ok: true }
}

export async function deleteEraAction(id: number): Promise<{ ok: boolean; error?: string }> {
  return deleteEntityAction('eras', id)
}

// ─── Map pin actions ───────────────────────────────────────────────────────────
// createEntityAction's generic insert drops any non-primitive field (so it never has to resolve
// relationships at create time) — geometry is JSON, so it is always set in a follow-up call here.
export async function createMapPinAction(data: {
  mapId: number
  name: string
  shape: 'pin' | 'label' | 'line' | 'circle' | 'polygon'
  geometry: unknown
  icon?: string | null
  color?: string | null
  group?: string | null
  layer?: string | null
}): Promise<{ id: number; code?: string; error?: string }> {
  const created = await createEntityAction('map-pins', {
    mapId: data.mapId, name: data.name, shape: data.shape,
    icon: data.icon ?? null, color: data.color ?? null, group: data.group ?? null, layer: data.layer ?? null,
  })
  if (created.error || !created.id) return created
  const geomRes = await updateFieldAction('map-pins', created.id, 'geometry', data.geometry)
  if (!geomRes.ok) return { id: created.id, code: created.code, error: geomRes.error }
  revalidatePath('/maps')
  return created
}

export async function updateMapPinGeometryAction(id: number, geometry: unknown): Promise<{ ok: boolean; error?: string }> {
  const res = await updateFieldAction('map-pins', id, 'geometry', geometry)
  revalidatePath('/maps')
  return res
}

export async function resolveEntryForLinkAction(
  code: string
): Promise<{ collection: string; entryId: number; name: string } | null> {
  const { resolveCodeLookup } = await import('@/lib/world/queries')
  const result = await resolveCodeLookup(code)
  if (!result) return null
  const { getEntryByCode } = await import('@/lib/world/queries')
  const entry = await getEntryByCode(result.collection, result.code) as { id: number } | null
  if (!entry) return null
  return { collection: result.collection, entryId: entry.id, name: result.name }
}

// Like resolveEntryForLinkAction, but also returns the resolved code itself — for fields that
// store a plain code string (a chronicle's filter.involvesCodes), not a foreign-key id.
export async function resolveCodeForDisplayAction(query: string): Promise<{ code: string; collection: string; name: string } | null> {
  const { resolveCodeLookup } = await import('@/lib/world/queries')
  return resolveCodeLookup(query)
}

export async function updateMapPinLinksAction(
  mapPinId: number,
  links: { entryCollection: string; entryId: number }[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.mapPinLinks).where(eq(schema.mapPinLinks.mapPinId, mapPinId))
    if (links.length > 0) {
      await appDb.insert(schema.mapPinLinks).values(
        links.map(l => ({ mapPinId, entryCollection: l.entryCollection, entryId: l.entryId }))
      )
    }
    await appDb.update(schema.mapPins).set({ updatedAt: new Date() }).where(eq(schema.mapPins.id, mapPinId))
    await syncLinksForRecord('map-pins', mapPinId)
    revalidatePath('/maps')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── Beat actions (step S5) ────────────────────────────────────────────────────
// Unrelated to the legacy `stories.beats` display block on the story page (dead code from before
// the Drizzle migration, no backing column) -- this is the new `beats` collection (code B).

export async function createBeatAction(data: {
  storyId: number
  name: string
  summary?: string | null
  order: number
  startYear?: number | null
  yearLabel?: string | null
  stage?: string | null
}): Promise<{ id: number; code?: string; error?: string }> {
  return createEntityAction('beats', data)
}

// Step BD2: dragging a card between the beats board's columns. Changes only which stage of the
// story's chosen plot structure the beat sits in -- never startYear/yearLabel (hard rule 3/18, a
// drag never carries two meanings at once).
export async function updateBeatStageAction(beatId: number, stage: string | null): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.update(schema.beats).set({ stage, updatedAt: new Date() }).where(eq(schema.beats.id, beatId))
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function updateBeatInvolvesAction(
  beatId: number,
  involves: { relationTo: string; value: number }[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.beatInvolves).where(eq(schema.beatInvolves.beatId, beatId))
    if (involves.length > 0) {
      await appDb.insert(schema.beatInvolves).values(
        involves.map(i => ({ beatId, entryCollection: i.relationTo, entryId: i.value }))
      )
    }
    await appDb.update(schema.beats).set({ updatedAt: new Date() }).where(eq(schema.beats.id, beatId))
    await syncLinksForRecord('beats', beatId)
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// Swaps a beat's order with its neighbor. A plain up/down move rather than a dnd-kit drag, since
// automation cannot start a dnd-kit drag (CLAUDE.md Gotchas) and this needs to be verifiable here.
export async function moveBeatAction(storyId: number, beatId: number, direction: 'up' | 'down'): Promise<{ ok: boolean; error?: string }> {
  try {
    const beats = await appDb.select({ id: schema.beats.id, order: schema.beats.order })
      .from(schema.beats).where(eq(schema.beats.storyId, storyId)).orderBy(schema.beats.order)
    const idx = beats.findIndex(b => b.id === beatId)
    if (idx < 0) return { ok: false, error: 'This beat no longer exists.' }
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= beats.length) return { ok: true } // already at an end, no-op

    const a = beats[idx]
    const b = beats[swapIdx]
    await appDb.update(schema.beats).set({ order: b.order, updatedAt: new Date() }).where(eq(schema.beats.id, a.id))
    await appDb.update(schema.beats).set({ order: a.order, updatedAt: new Date() }).where(eq(schema.beats.id, b.id))
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// Step B6: the story map board reorders beat cards by dragged x-position. Unlike the board's own
// nodePositions (board-only layout, staged until "Save view"), beats.order is read by the Story
// page's beats lane independently of any one board's view, so this writes immediately on drop --
// the same "derive one value from the drag, write it now" pattern as the canvas's year fields
// (hard rule 18), not gated behind a save step.
export async function reorderBeatsByCodeAction(orderedCodes: string[]): Promise<{ ok: boolean; error?: string }> {
  try {
    const codes = orderedCodes.map(c => c.toUpperCase())
    const rows = await appDb.select({ id: schema.beats.id, code: schema.beats.code })
      .from(schema.beats).where(inArray(schema.beats.code, codes))
    const idByCode = new Map(rows.map(r => [r.code, r.id]))
    await Promise.all(codes.map((code, order) => {
      const id = idByCode.get(code)
      return id == null ? Promise.resolve() : appDb.update(schema.beats).set({ order, updatedAt: new Date() }).where(eq(schema.beats.id, id))
    }))
    revalidatePath('/boards')
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// Promotes a beat to a canon event (plan decision 7). Creates the event from the beat's own
// fields, copies its involves list, and marks the beat promoted -- the beat itself stays in place
// so the lane keeps a record of the story's plan.
export async function promoteBeatToEventAction(beatId: number): Promise<{ ok: boolean; eventCode?: string; error?: string }> {
  try {
    const [beat] = await appDb.select().from(schema.beats).where(eq(schema.beats.id, beatId)).limit(1)
    if (!beat) return { ok: false, error: 'This beat no longer exists.' }
    if (beat.state === 'promoted' && beat.promotedToEventId) {
      const [existing] = await appDb.select({ code: schema.events.code }).from(schema.events).where(eq(schema.events.id, beat.promotedToEventId)).limit(1)
      return { ok: true, eventCode: existing?.code }
    }

    const created = await createEntityAction('events', {
      name: beat.name,
      summary: beat.summary,
      startYear: beat.startYear,
      yearLabel: beat.yearLabel,
    })
    if (created.error || !created.id) return { ok: false, error: created.error }

    const involvesRows = await appDb.select({
      entryCollection: schema.beatInvolves.entryCollection, entryId: schema.beatInvolves.entryId,
    }).from(schema.beatInvolves).where(eq(schema.beatInvolves.beatId, beatId))
    if (involvesRows.length > 0) {
      await appDb.insert(schema.eventInvolves).values(
        involvesRows.map(r => ({ eventId: created.id, entryCollection: r.entryCollection, entryId: r.entryId }))
      )
      await syncLinksForRecord('events', created.id)
    }

    await appDb.update(schema.beats)
      .set({ state: 'promoted', promotedToEventId: created.id, updatedAt: new Date() })
      .where(eq(schema.beats.id, beatId))
    await syncLinksForRecord('beats', beatId)

    revalidatePath('/stories')
    revalidatePath('/timeline')
    revalidatePath('/events')
    return { ok: true, eventCode: created.code }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// Step SB4: "Make this a..." on a Story Builder box. Converting a beat to an entry type is not a
// type change between two already-coded tables (hard rule 6's moveEntryAction) -- a beat becoming,
// say, a character seeds a brand-new character record from the beat's content. The beat itself stays
// in place, marked promoted, the same way promoteBeatToEventAction already does for events (so the
// Story -> Beats lane keeps its plan record); for the canvas, the new entity's box replaces the
// beat's box at the same board position once this returns.
const BEAT_CONVERT_COLLECTIONS = ['characters', 'locations', 'events', 'stories', 'lore'] as const
export type BeatConvertCollection = (typeof BEAT_CONVERT_COLLECTIONS)[number]

export async function convertBeatToEntityAction(
  beatId: number,
  collection: BeatConvertCollection
): Promise<{ ok: boolean; code?: string; id?: number; error?: string }> {
  try {
    const [beat] = await appDb.select().from(schema.beats).where(eq(schema.beats.id, beatId)).limit(1)
    if (!beat) return { ok: false, error: 'This beat no longer exists.' }

    if (collection === 'events') {
      const result = await promoteBeatToEventAction(beatId)
      if (!result.ok) return { ok: false, error: result.error }
      const [row] = await appDb.select({ id: schema.events.id }).from(schema.events).where(eq(schema.events.code, result.eventCode!)).limit(1)
      return { ok: true, code: result.eventCode, id: row?.id }
    }

    // Only fields the target table actually has (db/schema.ts): stories carry startYear/yearLabel
    // like events, characters carry birthYear instead, locations and lore carry neither yet.
    const fields: Record<string, unknown> = { name: beat.name, summary: beat.summary }
    if (collection === 'stories') {
      fields.startYear = beat.startYear
      fields.yearLabel = beat.yearLabel
    }
    if (collection === 'characters') {
      fields.birthYear = beat.startYear
    }

    const created = await createEntityAction(collection, fields)
    if (created.error || !created.id) return { ok: false, error: created.error }

    await appDb.update(schema.beats)
      .set({ state: 'promoted', updatedAt: new Date() })
      .where(eq(schema.beats.id, beatId))

    revalidatePath('/story-builder')
    revalidatePath(`/${collection}`)
    return { ok: true, code: created.code, id: created.id }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── searchForEntry ───────────────────────────────────────────────────────────
export async function searchForEntry(query: string): Promise<{ code: string; collection: string } | null> {
  const { resolveCodeLookup } = await import('@/lib/world/queries')
  const result = await resolveCodeLookup(query)
  if (!result) return null
  return { code: result.code, collection: result.collection }
}

// ─── createEntityAction ───────────────────────────────────────────────────────
export async function createEntityAction(
  collection: string,
  data: Record<string, unknown>
): Promise<{ id: number; code?: string; slug?: string; error?: string }> {
  try {
    const prefix = getPrefixForCollection(collection)
    if (!prefix) return { id: 0, error: `Unknown collection: ${collection}` }

    const code = await assignNextCode(prefix)
    const name = String(data.name ?? 'Untitled')
    const baseSlug = slugify(name)
    const slug = baseSlug ? `${baseSlug}-${code.toLowerCase()}` : code.toLowerCase()

    const table = getTable(collection)
    if (!table) return { id: 0, error: `No table for collection: ${collection}` }

    const insertData: Record<string, unknown> = { ...data, code, slug, name }
    // Remove relationship fields that need ID resolution; they are set after create.
    // Any value that is not a primitive is dropped here (components handle them via updateFieldAction).
    for (const [k, v] of Object.entries(insertData)) {
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        delete insertData[k]
      }
    }

    const [row] = await (appDb.insert(table as never) as ReturnType<typeof appDb.insert>)
      .values(insertData as never)
      .returning({ id: (table as typeof schema.characters).id })

    const newId = (row as { id: number }).id
    await syncLinksForRecord(collection, newId)

    revalidatePath(`/${collection}`)
    revalidatePath('/')
    return { id: newId, code, slug }
  } catch (err) {
    return { id: 0, error: String(err) }
  }
}

// ─── updateFieldAction ────────────────────────────────────────────────────────
// Label check (step S7, no AI): a numeric yearLabel that disagrees with startYear is a data
// inconsistency the app can catch deterministically, with no model call. Flagged through the
// same reviewNote + UNK mechanism every other best guess uses (hard rule 13), not a new table.
async function checkEventLabelMismatch(id: number): Promise<void> {
  const [row] = await appDb.select({
    startYear: schema.events.startYear,
    yearLabel: schema.events.yearLabel,
    reviewNote: schema.events.reviewNote,
    tagIds: schema.events.tagIds,
  }).from(schema.events).where(eq(schema.events.id, id)).limit(1)
  if (!row || row.startYear == null || !row.yearLabel) return

  const numbers = [...row.yearLabel.matchAll(/-?\d+/g)].map((m) => Number(m[0]))
  if (numbers.length === 0 || numbers.includes(row.startYear)) return

  const note = `Year label "${row.yearLabel}" does not match the start year (${row.startYear}).`
  const existingNote = row.reviewNote ?? ''
  if (existingNote.includes(note)) return

  const unkId = await getUnkTagId()
  const tagIds = [...((row.tagIds as number[] | null) ?? [])]
  if (unkId && !tagIds.includes(unkId)) tagIds.push(unkId)

  await appDb.update(schema.events).set({
    reviewNote: existingNote ? `${existingNote}\n${note}` : note,
    tagIds,
    updatedAt: new Date(),
  }).where(eq(schema.events.id, id))
}

export async function updateFieldAction(
  collection: string,
  id: number,
  field: string,
  value: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const table = getTable(collection)
    if (!table) return { ok: false, error: `No table for: ${collection}` }

    await (appDb.update(table as never) as ReturnType<typeof appDb.update>)
      .set({ [field]: value, updatedAt: new Date() } as never)
      .where(eq((table as typeof schema.characters).id, id))

    if (isLinkRelevantField(collection, field)) {
      await syncLinksForRecord(collection, id)
    }

    if (collection === 'events' && (field === 'startYear' || field === 'yearLabel')) {
      await checkEventLabelMismatch(id)
    }

    // Fix 2: a box's horizontal position on the Story Builder canvas is read straight from the
    // record's own year field (hard rule 18). Editing that field from an entity's own detail page
    // doesn't touch /story-builder, so without this its canvas card stays put until a manual
    // refresh re-fetches it.
    if (CANVAS_YEAR_FIELD[collection] === field) {
      revalidatePath('/story-builder')
    }

    revalidatePath(`/${collection}`)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── details rows ─────────────────────────────────────────────────────────────
type DetailRow = { label: string; value: string; inInfobox: boolean; id?: string }

async function readDetails(collection: string, id: number): Promise<DetailRow[] | null> {
  const table = getTable(collection)
  if (!table) return null
  const rows = await appDb.select({ details: table.details }).from(table as never).where(eq(table.id, id)).limit(1)
  const row = (rows as { details: DetailRow[] | null }[])[0]
  return row ? (row.details ?? []) : null
}

const isSheetRow = (r: DetailRow) => typeof r.id === 'string' && r.id.startsWith(SHEET_ROW_PREFIX)

// ─── updateDetailsAction ──────────────────────────────────────────────────────
// Saves the free-form detail rows. Sheet answers (character sheet, questionnaire, plot outline)
// live in the same column and are kept as they are, since the details editor never shows them.
export async function updateDetailsAction(
  collection: string,
  id: number,
  details: DetailRow[]
): Promise<{ ok: boolean; error?: string }> {
  const current = await readDetails(collection, id)
  const keep = (current ?? []).filter(isSheetRow)
  const nextDetails = [...details.filter((d) => !isSheetRow(d)), ...keep]
  const result = await updateFieldAction(collection, id, 'details', nextDetails)

  if (result.ok) {
    const changed = changedReplacedFields(current ?? [], nextDetails)
    if (changed.length > 0) await flagStaleClaims(collection, id, changed)
  }
  return result
}

// ─── saveSheetAnswerAction ────────────────────────────────────────────────────
// Saves one answer on a sheet. An empty answer removes its row.
export async function saveSheetAnswerAction(
  collection: string,
  id: number,
  key: string,
  label: string,
  value: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const current = await readDetails(collection, id)
    if (current === null) return { ok: false, error: `Not found: ${collection} ${id}` }
    const rowId = `${SHEET_ROW_PREFIX}${key}`
    const rest = current.filter((r) => r.id !== rowId)
    const trimmed = value.trim()
    const next = trimmed ? [...rest, { id: rowId, label, value: trimmed, inInfobox: false }] : rest
    return await updateFieldAction(collection, id, 'details', next)
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── setSheetKeyHiddenAction ─────────────────────────────────────────────────
// Hides or unhides one sheet question on this one entry only (Phase 13 stage 1a) -- the shared
// template in lib/sheets/templates.ts never changes, and nothing under the key is deleted, just
// not shown.
export async function setSheetKeyHiddenAction(
  collection: string,
  id: number,
  key: string,
  hidden: boolean
): Promise<{ ok: boolean; error?: string }> {
  try {
    const current = await readDetails(collection, id)
    if (current === null) return { ok: false, error: `Not found: ${collection} ${id}` }
    const existing = hiddenSheetKeys(current)
    const nextKeys = hidden
      ? Array.from(new Set([...existing, key]))
      : existing.filter((k) => k !== key)
    const rest = current.filter((r) => r.id !== HIDDEN_KEYS_ROW_ID)
    const next = nextKeys.length > 0
      ? [...rest, { id: HIDDEN_KEYS_ROW_ID, label: 'Hidden sheet keys', value: JSON.stringify(nextKeys), inInfobox: false }]
      : rest
    return await updateFieldAction(collection, id, 'details', next)
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── checkDeleteConflictsAction ───────────────────────────────────────────────
export async function checkDeleteConflictsAction(
  collection: string,
  id: number,
  code: string
): Promise<{ conflicts: { collection: string; code: string; name: string }[] }> {
  const conflicts: { collection: string; code: string; name: string }[] = []

  // Relationships with fromCode or toCode matching
  const rels = await appDb.select({
    id: schema.relationships.id,
    code: schema.relationships.code,
    fromCode: schema.relationships.fromCode,
    toCode: schema.relationships.toCode,
    title: schema.relationships.title,
  }).from(schema.relationships).where(
    or(
      eq(schema.relationships.fromCode, code),
      eq(schema.relationships.toCode, code)
    )
  )
  for (const r of rels) {
    conflicts.push({
      collection: 'relationships',
      code: r.code,
      name: r.title ?? `Relationship ${r.fromCode} -> ${r.toCode}`,
    })
  }

  // Children in same collection
  const table = getTable(collection)
  if (table && collection !== 'events' && collection !== 'stories' && collection !== 'writing') {
    const children = await appDb.select({
      id: (table as typeof schema.characters).id,
      code: (table as typeof schema.characters).code,
      name: (table as typeof schema.characters).name,
    }).from(table as never).where(eq((table as typeof schema.characters).parentId, id))
    for (const c of children as { id: number; code: string; name: string }[]) {
      conflicts.push({ collection, code: c.code, name: c.name })
    }
  }
  if (collection === 'events') {
    const children = await appDb.select({ id: schema.events.id, code: schema.events.code, name: schema.events.name })
      .from(schema.events).where(eq(schema.events.parentId, id))
    for (const c of children) conflicts.push({ collection: 'events', code: c.code, name: c.name })
  }

  // Events that involve this entry
  if (collection !== 'events' && collection !== 'stories' && collection !== 'writing' && collection !== 'relationships') {
    const involveRows = await appDb.select({ eventId: schema.eventInvolves.eventId })
      .from(schema.eventInvolves)
      .where(and(eq(schema.eventInvolves.entryId, id), eq(schema.eventInvolves.entryCollection, collection)))
    if (involveRows.length > 0) {
      const eventIds = involveRows.map(r => r.eventId)
      const evts = await appDb.select({ id: schema.events.id, code: schema.events.code, name: schema.events.name })
        .from(schema.events)
        .where(eq(schema.events.id, eventIds[0]))
      for (const e of evts) conflicts.push({ collection: 'events', code: e.code, name: e.name })
    }
  }

  // Beats planned for this story
  if (collection === 'stories') {
    const beatRows = await appDb.select({ id: schema.beats.id, code: schema.beats.code, name: schema.beats.name })
      .from(schema.beats).where(eq(schema.beats.storyId, id))
    for (const b of beatRows) conflicts.push({ collection: 'beats', code: b.code, name: b.name })
  }

  // Stories that dramatize this event
  if (collection === 'events') {
    const dramatizeRows = await appDb.select({ storyId: schema.storyDramatizes.storyId })
      .from(schema.storyDramatizes)
      .where(eq(schema.storyDramatizes.eventId, id))
    if (dramatizeRows.length > 0) {
      const storyIds = dramatizeRows.map(r => r.storyId)
      const storyRows = await appDb.select({ id: schema.stories.id, code: schema.stories.code, name: schema.stories.name })
        .from(schema.stories)
        .where(eq(schema.stories.id, storyIds[0]))
      for (const s of storyRows) conflicts.push({ collection: 'stories', code: s.code, name: s.name })
    }
  }

  return { conflicts }
}

// ─── deleteEntityAction ───────────────────────────────────────────────────────
export async function deleteEntityAction(
  collection: string,
  id: number
): Promise<{ ok: boolean; error?: string }> {
  try {
    const table = getTable(collection)
    if (!table) return { ok: false, error: `No table for: ${collection}` }
    const rows = await appDb.select({ code: (table as typeof schema.characters).code })
      .from(table as never).where(eq((table as typeof schema.characters).id, id)).limit(1)
    const code = (rows[0] as { code: string } | undefined)?.code

    // No DB-level cascade is defined for map_pins/map_pin_links/event_pins/event_involves, so
    // clean up children by hand.
    if (collection === 'map-pins') {
      await appDb.delete(schema.mapPinLinks).where(eq(schema.mapPinLinks.mapPinId, id))
      await appDb.delete(schema.eventPins).where(eq(schema.eventPins.mapPinId, id))
    } else if (collection === 'events') {
      await appDb.delete(schema.eventInvolves).where(eq(schema.eventInvolves.eventId, id))
      await appDb.delete(schema.eventPins).where(eq(schema.eventPins.eventId, id))
      await appDb.delete(schema.eventArcs).where(eq(schema.eventArcs.eventId, id))
      await appDb.delete(schema.eventThemes).where(eq(schema.eventThemes.eventId, id))
    } else if (collection === 'beats') {
      await appDb.delete(schema.beatInvolves).where(eq(schema.beatInvolves.beatId, id))
    } else if (collection === 'arcs') {
      await appDb.delete(schema.eventArcs).where(eq(schema.eventArcs.arcId, id))
      await appDb.delete(schema.arcThemes).where(eq(schema.arcThemes.arcId, id))
      await appDb.update(schema.arcs).set({ parentId: null }).where(eq(schema.arcs.parentId, id))
    } else if (collection === 'stories') {
      // Step EN4. storyInvolves/storyDramatizes/beats are not cleaned up here -- a pre-existing
      // gap (neither has a DB-level cascade), found while adding this branch but out of scope for
      // the story_themes fix; flagged in the error log, not fixed.
      await appDb.delete(schema.storyThemes).where(eq(schema.storyThemes.storyId, id))
    } else if (collection === 'themes') {
      await appDb.delete(schema.arcThemes).where(eq(schema.arcThemes.themeId, id))
      await appDb.delete(schema.eventThemes).where(eq(schema.eventThemes.themeId, id))
      await appDb.delete(schema.storyThemes).where(eq(schema.storyThemes.themeId, id))
      await appDb.update(schema.themes).set({ inverseThemeId: null }).where(eq(schema.themes.inverseThemeId, id))
    } else if (collection === 'maps') {
      const pins = await appDb.select({ id: schema.mapPins.id, code: schema.mapPins.code })
        .from(schema.mapPins).where(eq(schema.mapPins.mapId, id))
      for (const pin of pins) {
        await appDb.delete(schema.mapPinLinks).where(eq(schema.mapPinLinks.mapPinId, pin.id))
      }
      if (pins.length) {
        await appDb.delete(schema.mapPins).where(eq(schema.mapPins.mapId, id))
        for (const pin of pins) await removeRecordLinks(pin.code)
      }
    }

    await (appDb.delete(table as never) as ReturnType<typeof appDb.delete>)
      .where(eq((table as typeof schema.characters).id, id))
    if (code) await removeRecordLinks(code)

    revalidatePath(`/${collection}`)
    revalidatePath('/')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── createRelationshipAction ─────────────────────────────────────────────────
export async function createRelationshipAction(
  fromCode: string,
  toCode: string,
  type: string,
  notes?: string,
  startYear?: number | null,
  endYear?: number | null,
  offsetYears?: number | null
): Promise<{ ok: boolean; id?: number; error?: string }> {
  try {
    const fromCollection = PREFIX_TO_SLUG[fromCode[0]]
    const toCollection = PREFIX_TO_SLUG[toCode[0]]
    if (!fromCollection || !toCollection) return { ok: false, error: 'Unknown code prefix' }

    const fromTable = getTable(fromCollection)
    const toTable = getTable(toCollection)
    if (!fromTable || !toTable) return { ok: false, error: 'Unknown collection table' }

    const [fromRows, toRows] = await Promise.all([
      appDb.select({ id: (fromTable as typeof schema.characters).id })
        .from(fromTable as never)
        .where(eq((fromTable as typeof schema.characters).code, fromCode))
        .limit(1),
      appDb.select({ id: (toTable as typeof schema.characters).id })
        .from(toTable as never)
        .where(eq((toTable as typeof schema.characters).code, toCode))
        .limit(1),
    ])
    const fromId = (fromRows[0] as { id: number } | undefined)?.id
    const toId = (toRows[0] as { id: number } | undefined)?.id
    if (!fromId || !toId) return { ok: false, error: 'One or both records not found' }

    const { RELATIONSHIP_TYPES } = await import('@/lib/relationshipTypes')
    const relType = RELATIONSHIP_TYPES.find(t => t.value === type)
    const typeLabel = relType?.label ?? type
    const code = await assignNextCode('X')
    const title = `${fromCode} ${typeLabel} ${toCode}`

    const [rel] = await appDb.insert(schema.relationships).values({
      code,
      fromCollection,
      fromId,
      fromCode,
      toCollection,
      toId,
      toCode,
      type,
      notes: notes ?? null,
      startYear: startYear ?? null,
      endYear: endYear ?? null,
      offsetYears: offsetYears ?? null,
      title,
    }).returning({ id: schema.relationships.id })

    const relId = (rel as { id: number }).id
    await syncLinksForRecord('relationships', relId)

    return { ok: true, id: relId }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── updateRelationshipAction ─────────────────────────────────────────────────
// Step U2: edit a relationship in place rather than deleting and recreating it, so its code and
// any history referencing it survive. myCode tells us which end is "mine" (unchanged) so
// patch.otherCode always means the far end, regardless of which side the record was opened from.
export async function updateRelationshipAction(
  id: number,
  myCode: string,
  patch: { type?: string; otherCode?: string; startYear?: number | null; endYear?: number | null; offsetYears?: number | null; notes?: string | null }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const rows = await appDb.select().from(schema.relationships).where(eq(schema.relationships.id, id)).limit(1)
    const rel = rows[0]
    if (!rel) return { ok: false, error: 'Relationship not found' }

    const updateData: Record<string, unknown> = { updatedAt: new Date() }

    if (patch.otherCode !== undefined && patch.otherCode.trim()) {
      const otherCode = patch.otherCode.trim().toUpperCase()
      const otherCollection = PREFIX_TO_SLUG[otherCode[0]]
      if (!otherCollection) return { ok: false, error: 'Unknown code prefix' }
      const otherTable = getTable(otherCollection)
      if (!otherTable) return { ok: false, error: 'Unknown collection table' }
      const otherRows = await appDb.select({ id: (otherTable as typeof schema.characters).id })
        .from(otherTable as never).where(eq((otherTable as typeof schema.characters).code, otherCode)).limit(1)
      const otherId = (otherRows[0] as { id: number } | undefined)?.id
      if (!otherId) return { ok: false, error: 'Record not found' }

      if (rel.fromCode === myCode) {
        updateData.toCollection = otherCollection
        updateData.toId = otherId
        updateData.toCode = otherCode
      } else {
        updateData.fromCollection = otherCollection
        updateData.fromId = otherId
        updateData.fromCode = otherCode
      }
    }

    if (patch.type !== undefined) updateData.type = patch.type
    if (patch.startYear !== undefined) updateData.startYear = patch.startYear
    if (patch.endYear !== undefined) updateData.endYear = patch.endYear
    if (patch.offsetYears !== undefined) updateData.offsetYears = patch.offsetYears
    if (patch.notes !== undefined) updateData.notes = patch.notes

    if (patch.type !== undefined || patch.otherCode !== undefined) {
      const { RELATIONSHIP_TYPES } = await import('@/lib/relationshipTypes')
      const finalType = (updateData.type as string | undefined) ?? rel.type
      const finalFromCode = (updateData.fromCode as string | undefined) ?? rel.fromCode
      const finalToCode = (updateData.toCode as string | undefined) ?? rel.toCode
      const typeLabel = RELATIONSHIP_TYPES.find(t => t.value === finalType)?.label ?? finalType
      updateData.title = `${finalFromCode} ${typeLabel} ${finalToCode}`
    }

    await appDb.update(schema.relationships).set(updateData).where(eq(schema.relationships.id, id))
    await syncLinksForRecord('relationships', id)

    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── deleteRelationshipAction ─────────────────────────────────────────────────
export async function deleteRelationshipAction(id: number): Promise<{ ok: boolean; error?: string }> {
  try {
    const rows = await appDb.select({ code: schema.relationships.code })
      .from(schema.relationships).where(eq(schema.relationships.id, id)).limit(1)
    const code = rows[0]?.code

    await appDb.delete(schema.relationships).where(eq(schema.relationships.id, id))
    if (code) await removeRecordLinks(code)

    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── updateTagsAction ─────────────────────────────────────────────────────────
export async function updateTagsAction(
  collection: string,
  id: number,
  tagIds: number[],
  reviewNote?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const table = getTable(collection)
    if (!table) return { ok: false, error: `No table for: ${collection}` }
    const updateData: Record<string, unknown> = { tagIds, updatedAt: new Date() }
    if (reviewNote !== undefined) updateData.reviewNote = reviewNote
    await (appDb.update(table as never) as ReturnType<typeof appDb.update>)
      .set(updateData as never)
      .where(eq((table as typeof schema.characters).id, id))
    revalidatePath(`/${collection}`)
    revalidatePath('/review')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── bulkSetFieldAction ────────────────────────────────────────────────────────
// Step U4: the table and board views' multi-select bulk bar and the board's drag-to-change-column
// both set one field on several records at once. Reuses updateFieldAction per id so link index
// resync and revalidation stay exactly as they are for a single edit.
export async function bulkSetFieldAction(
  collection: string,
  ids: number[],
  field: string,
  value: unknown
): Promise<{ ok: boolean; error?: string }> {
  for (const id of ids) {
    const result = await updateFieldAction(collection, id, field, value)
    if (!result.ok) return result
  }
  return { ok: true }
}

// ─── bulkSetTagAction ──────────────────────────────────────────────────────────
export async function bulkSetTagAction(
  collection: string,
  ids: number[],
  tagId: number,
  add: boolean
): Promise<{ ok: boolean; error?: string }> {
  try {
    const table = getTable(collection)
    if (!table) return { ok: false, error: `No table for: ${collection}` }
    for (const id of ids) {
      const rows = await appDb.select({ tagIds: (table as typeof schema.characters).tagIds })
        .from(table as never).where(eq((table as typeof schema.characters).id, id)).limit(1)
      const current = (rows[0] as { tagIds: number[] | null } | undefined)?.tagIds ?? []
      const next = add ? Array.from(new Set([...current, tagId])) : current.filter(t => t !== tagId)
      await updateTagsAction(collection, id, next)
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── bulkDeleteAction ──────────────────────────────────────────────────────────
// Skips any record with real conflicts (same check as the single-record delete flow) rather than
// cascading through them, and reports what it skipped so the caller can show it.
export async function bulkDeleteAction(
  collection: string,
  ids: number[]
): Promise<{
  ok: boolean
  deleted: number[]
  skipped: { id: number; conflicts: { collection: string; code: string; name: string }[] }[]
}> {
  const table = getTable(collection)
  if (!table) return { ok: false, deleted: [], skipped: [] }

  const deleted: number[] = []
  const skipped: { id: number; conflicts: { collection: string; code: string; name: string }[] }[] = []
  for (const id of ids) {
    const rows = await appDb.select({ code: (table as typeof schema.characters).code })
      .from(table as never).where(eq((table as typeof schema.characters).id, id)).limit(1)
    const code = (rows[0] as { code: string } | undefined)?.code ?? ''
    const { conflicts } = await checkDeleteConflictsAction(collection, id, code)
    if (conflicts.length > 0) {
      skipped.push({ id, conflicts })
      continue
    }
    const result = await deleteEntityAction(collection, id)
    if (result.ok) deleted.push(id)
  }
  return { ok: true, deleted, skipped }
}

// ─── attachImageAction ────────────────────────────────────────────────────────
export async function attachImageAction(
  collection: string,
  id: number,
  mediaId: number | null
): Promise<{ ok: boolean; error?: string }> {
  return updateFieldAction(collection, id, 'imageId', mediaId)
}

// ─── updateEventInvolvesAction ────────────────────────────────────────────────
export async function updateEventInvolvesAction(
  eventId: number,
  involves: { relationTo: string; value: number }[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    // Delete all existing involves for this event
    await appDb.delete(schema.eventInvolves).where(eq(schema.eventInvolves.eventId, eventId))
    // Insert new ones
    if (involves.length > 0) {
      await appDb.insert(schema.eventInvolves).values(
        involves.map(i => ({
          eventId,
          entryCollection: i.relationTo,
          entryId: i.value,
        }))
      )
    }
    await appDb.update(schema.events).set({ updatedAt: new Date() }).where(eq(schema.events.id, eventId))
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── addStoryInvolvesAction / removeStoryInvolvesAction ───────────────────────
// Step SB5: a character-onto-story merge adds one entry to the story's involves list without
// touching the rest of it (unlike updateEventInvolvesAction/updateStoryInvolvesAction-style full
// replacements elsewhere, which the story edit form already owns). Mirrors storyInvolves's own
// unique(storyId, entryCollection, entryId) constraint.
export async function addStoryInvolvesAction(
  storyId: number,
  entryCollection: string,
  entryId: number
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.storyInvolves)
      .values({ storyId, entryCollection, entryId })
      .onConflictDoNothing()
    await appDb.update(schema.stories).set({ updatedAt: new Date() }).where(eq(schema.stories.id, storyId))
    await syncLinksForRecord('stories', storyId)
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeStoryInvolvesAction(
  storyId: number,
  entryCollection: string,
  entryId: number
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.storyInvolves).where(and(
      eq(schema.storyInvolves.storyId, storyId),
      eq(schema.storyInvolves.entryCollection, entryCollection),
      eq(schema.storyInvolves.entryId, entryId)
    ))
    await appDb.update(schema.stories).set({ updatedAt: new Date() }).where(eq(schema.stories.id, storyId))
    await syncLinksForRecord('stories', storyId)
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── addEventInvolvesAction / removeEventInvolvesAction ───────────────────────
// Step SB5: a character-onto-event merge adds one entry to the event's involves list without
// touching the rest of it (same additive pattern as addStoryInvolvesAction) -- this is what makes
// the event show up on the character's own page as one of their life events (hard rule 5,
// getEventsInvolving). Mirrors eventInvolves's own unique(eventId, entryCollection, entryId).
export async function addEventInvolvesAction(
  eventId: number,
  entryCollection: string,
  entryId: number
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.eventInvolves)
      .values({ eventId, entryCollection, entryId })
      .onConflictDoNothing()
    await appDb.update(schema.events).set({ updatedAt: new Date() }).where(eq(schema.events.id, eventId))
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeEventInvolvesAction(
  eventId: number,
  entryCollection: string,
  entryId: number
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.eventInvolves).where(and(
      eq(schema.eventInvolves.eventId, eventId),
      eq(schema.eventInvolves.entryCollection, entryCollection),
      eq(schema.eventInvolves.entryId, entryId)
    ))
    await appDb.update(schema.events).set({ updatedAt: new Date() }).where(eq(schema.events.id, eventId))
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── addStoryDramatizesAction / removeStoryDramatizesAction ───────────────────
// Step SB6: the story questions popup's "Events" question adds or removes one event from a
// story's own dramatizes list (which of its own events, not which world entries it involves --
// getEventsForStory in lib/world/queries.ts reads it back). Mirrors storyDramatizes's own
// unique(storyId, eventId).
export async function addStoryDramatizesAction(storyId: number, eventId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.storyDramatizes).values({ storyId, eventId }).onConflictDoNothing()
    await appDb.update(schema.stories).set({ updatedAt: new Date() }).where(eq(schema.stories.id, storyId))
    await syncLinksForRecord('stories', storyId)
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeStoryDramatizesAction(storyId: number, eventId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.storyDramatizes).where(and(
      eq(schema.storyDramatizes.storyId, storyId),
      eq(schema.storyDramatizes.eventId, eventId)
    ))
    await appDb.update(schema.stories).set({ updatedAt: new Date() }).where(eq(schema.stories.id, storyId))
    await syncLinksForRecord('stories', storyId)
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── updateEventPinsAction ─────────────────────────────────────────────────────
// Step W4: the map pins showing where an event happened. A chronicle uses these to move the map
// when an event is selected.
export async function updateEventPinsAction(
  eventId: number,
  mapPinIds: number[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.eventPins).where(eq(schema.eventPins.eventId, eventId))
    if (mapPinIds.length > 0) {
      await appDb.insert(schema.eventPins).values(mapPinIds.map(mapPinId => ({ eventId, mapPinId })))
    }
    await appDb.update(schema.events).set({ updatedAt: new Date() }).where(eq(schema.events.id, eventId))
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── generateAgeCompilationsAction ────────────────────────────────────────────
// Phase 7: "one compilation per age can be generated automatically as a starting point." Idempotent
// per hard rule 8 -- skips an age that already has a compilation of the same name, so re-running
// after creating more ages only fills in the new ones.
export async function generateAgeCompilationsAction(): Promise<{ created: number; skipped: number; error?: string }> {
  try {
    const ages = await appDb.select().from(schema.eras).where(eq(schema.eras.kind, 'age'))
    if (!ages.length) return { created: 0, skipped: 0 }

    const existing = await appDb.select({ name: schema.compilations.name }).from(schema.compilations).where(eq(schema.compilations.kind, 'age'))
    const existingNames = new Set(existing.map(e => e.name))

    const events = await appDb.select({ code: schema.events.code, startYear: schema.events.startYear }).from(schema.events)

    let created = 0
    let skipped = 0
    for (const age of ages) {
      if (existingNames.has(age.name)) { skipped++; continue }
      const items = events
        .filter(e => e.startYear != null && age.startYear != null && age.endYear != null && e.startYear >= age.startYear && e.startYear <= age.endYear)
        .sort((a, b) => (a.startYear ?? 0) - (b.startYear ?? 0))
        .map(e => e.code)

      const code = await assignNextCode('A')
      const baseSlug = slugify(age.name)
      const slug = baseSlug ? `${baseSlug}-${code.toLowerCase()}` : code.toLowerCase()
      await appDb.insert(schema.compilations).values({ code, slug, name: age.name, kind: 'age', items })
      created++
    }
    revalidatePath('/compilations')
    return { created, skipped }
  } catch (err) {
    return { created: 0, skipped: 0, error: String(err) }
  }
}

// ─── Helper: get code prefix for a collection ─────────────────────────────────
function getPrefixForCollection(collection: string): string | null {
  const { ENTITY_PREFIXES } = require('@/lib/codes') as typeof import('@/lib/codes')
  return (ENTITY_PREFIXES as Record<string, string>)[collection] ?? null
}

// ─── fetchMiniWikiEntryAction ──────────────────────────────────────────────────
// Phase 13: the Writing screen's mini-wiki sidebar is a client component (it needs to react to
// mentions appearing/disappearing as Bobby types), so it reaches the `server-only` queries module
// through this thin action wrapper rather than importing it directly.
export async function fetchMiniWikiEntryAction(collection: string, code: string): Promise<MiniWikiEntry | null> {
  return getMiniWikiEntry(collection, code)
}

// ─── updateDetailRowValueAction ────────────────────────────────────────────────
// Edits one existing details row's value in place (used by the mini-wiki sidebar's quick-facts
// and accordion fields) without touching its label or inInfobox flag -- unlike
// saveSheetAnswerAction, which always clears inInfobox, this is for editing a row that is already
// there, sheet answer or free attribute alike.
export async function updateDetailRowValueAction(
  collection: string,
  id: number,
  rowId: string,
  value: string,
): Promise<{ ok: boolean; error?: string }> {
  const current = await readDetails(collection, id)
  if (current === null) return { ok: false, error: `Not found: ${collection} ${id}` }
  const trimmed = value.trim()
  const next = current.map((r) => (r.id === rowId ? { ...r, value: trimmed } : r)).filter((r) => r.value)
  const result = await updateFieldAction(collection, id, 'details', next)
  if (result.ok) {
    const changed = changedReplacedFields(current, next)
    if (changed.length > 0) await flagStaleClaims(collection, id, changed)
  }
  return result
}
