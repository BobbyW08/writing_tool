'use server'
// Corpus assembly for predictive inline word completion (Phase 12, P2). Pulls plain, JSON-safe
// text from every field Bobby's own writing lives in -- nothing here ever touches lib/ai/ or any
// LLM (hard rule 1). The client builds the actual Map/Set-based index itself, the same pattern
// editor.tsx already uses for the entity-mention index (listLinkableNames + buildIndex).

import { isNotNull } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'

type DetailRow = { label: string; value: string }
type AliasRow = { alias: string }

// Every world collection that shares worldSharedCols (summary, body, details) and a name/aliases
// pair. Mirrors the table list in lib/studio/name-actions.ts's NAME_TABLES -- kept as its own
// local copy since a 'use server' file may only export async functions, not a shared constant.
const WORLD_TABLES = {
  characters: schema.characters,
  locations: schema.locations,
  items: schema.items,
  cultures: schema.cultures,
  factions: schema.factions,
  races: schema.races,
  languages: schema.languages,
  lore: schema.lore,
} as unknown as Record<string, typeof schema.characters>

function aliasList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return (raw as AliasRow[]).map((a) => (a?.alias ?? '').trim()).filter(Boolean)
}

function detailValues(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return (raw as DetailRow[]).map((d) => (d?.value ?? '').trim()).filter(Boolean)
}

export type PredictCorpus = { texts: string[]; entityNames: string[] }

export async function buildPredictIndexAction(): Promise<PredictCorpus> {
  const texts: string[] = []
  const entityNames: string[] = []

  await Promise.all(
    Object.values(WORLD_TABLES).map(async (table) => {
      const rows = await appDb
        .select({ name: table.name, aliases: table.aliases, summary: table.summary, body: table.body, details: table.details })
        .from(table)
      for (const r of rows) {
        if (r.name) entityNames.push(r.name)
        entityNames.push(...aliasList(r.aliases))
        if (r.summary) texts.push(r.summary)
        if (r.body) texts.push(r.body)
        texts.push(...detailValues(r.details))
      }
    }),
  )

  const events = await appDb
    .select({
      name: schema.events.name,
      aliases: schema.events.aliases,
      summary: schema.events.summary,
      body: schema.events.body,
      details: schema.events.details,
      whatHappened: schema.events.whatHappened,
      whyItHappened: schema.events.whyItHappened,
      whatItCaused: schema.events.whatItCaused,
      whatWasLearned: schema.events.whatWasLearned,
    })
    .from(schema.events)
  for (const r of events) {
    if (r.name) entityNames.push(r.name)
    entityNames.push(...aliasList(r.aliases))
    if (r.summary) texts.push(r.summary)
    if (r.body) texts.push(r.body)
    texts.push(...detailValues(r.details))
    if (r.whatHappened) texts.push(r.whatHappened)
    if (r.whyItHappened) texts.push(r.whyItHappened)
    if (r.whatItCaused) texts.push(r.whatItCaused)
    if (r.whatWasLearned) texts.push(r.whatWasLearned)
  }

  const stories = await appDb
    .select({ name: schema.stories.name, aliases: schema.stories.aliases, summary: schema.stories.summary, body: schema.stories.body, details: schema.stories.details })
    .from(schema.stories)
  for (const r of stories) {
    if (r.name) entityNames.push(r.name)
    entityNames.push(...aliasList(r.aliases))
    if (r.summary) texts.push(r.summary)
    if (r.body) texts.push(r.body)
    texts.push(...detailValues(r.details))
  }

  const writingRows = await appDb
    .select({ plainText: schema.writing.plainText })
    .from(schema.writing)
    .where(isNotNull(schema.writing.plainText))
  for (const r of writingRows) {
    if (r.plainText) texts.push(r.plainText)
  }

  return { texts, entityNames }
}
