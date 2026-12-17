'use server'

// Phase 13 stage 2: the Writing screen's right-hand mini-wiki sidebar needs the same quick-facts
// and sheet data the entity detail page shows, for whatever entity Bobby picks while he writes.
// This is a thin server action wrapper around the read path that page already uses, kept separate
// so neither page needs to change to support the other.

import { PREFIX_TO_SLUG } from '@/lib/codes'
import { getEntryByCode, buildCodeMap, getStoryByCode, getEventsForStory, getBeatsForStory } from '@/lib/world/queries'
import { getEntitySheet, ARCHETYPE_FIELD_NAME } from '@/lib/sheets/templates'
import { sheetAnswers, sheetLabels, hiddenSheetKeys, customSheetFields } from '@/lib/sheets/answers'
import { INFOBOX_FIELDS } from '@/lib/infobox'
import { COLLECTION_FIELDS } from '@/lib/world/fields'

export type MiniWikiData = {
  collection: string
  docId: number
  code: string
  name: string
  summary: string | null
  image: { id: number; url?: string; alt?: string; filename?: string } | null
  fixedFields: { def: { label: string; field: string }; value: unknown; isRelationship?: boolean }[]
  infoboxDetails: { label: string; value: string }[]
  sheet: { title: string; sections: import('@/lib/sheets/templates').SheetSection[]; credit?: string } | null
  answers: Record<string, string>
  labels: Record<string, string>
  hiddenKeys: string[]
  customFields: ReturnType<typeof customSheetFields>
  codeMap: Record<string, { name: string; collection: string } | null>
}

export async function getMiniWikiAction(rawCode: string): Promise<{ ok: boolean; data?: MiniWikiData; error?: string }> {
  const code = rawCode.trim().toUpperCase()
  const collection = PREFIX_TO_SLUG[code[0]]
  if (!collection) return { ok: false, error: `${rawCode} isn't a recognized code.` }

  const doc = await getEntryByCode(collection, code) as Record<string, unknown> | null
  if (!doc) return { ok: false, error: `No record found for ${code}.` }

  const details = (doc.details ?? []) as { label: string; value?: string | null; inInfobox?: boolean | null; id?: string | null }[]
  const rawImage = doc.image as { id: number; url?: string | null; alt?: string | null; filename?: string | null } | null | undefined
  const image = rawImage ? {
    id: rawImage.id,
    url: rawImage.url ?? undefined,
    alt: rawImage.alt ?? undefined,
    filename: rawImage.filename ?? undefined,
  } : null

  const relationshipFieldNames = new Set(
    (COLLECTION_FIELDS[collection] ?? []).filter((f) => f.kind === 'relationship').map((f) => f.name)
  )
  const infoboxFieldDefs = INFOBOX_FIELDS[collection] ?? []
  const fixedFields = infoboxFieldDefs.map((def) => ({
    def,
    value: doc[def.field],
    isRelationship: relationshipFieldNames.has(def.field),
  }))
  const infoboxDetails = details.filter((d) => d.inInfobox).map((d) => ({ label: d.label, value: d.value ?? '' }))

  const archetypeFieldName = ARCHETYPE_FIELD_NAME[collection] ?? null
  const archetypeValue = (archetypeFieldName ? doc[archetypeFieldName] : null) as string | null
  const sheet = getEntitySheet(collection, archetypeValue)

  const allTexts = [doc.summary as string | null, ...(details.map((d) => d.value) ?? [])]
  const codeMap = await buildCodeMap(allTexts)

  return {
    ok: true,
    data: {
      collection,
      docId: doc.id as number,
      code: (doc.code as string) ?? code,
      name: (doc.name as string) ?? code,
      summary: (doc.summary as string | null) ?? null,
      image,
      fixedFields,
      infoboxDetails,
      sheet,
      answers: sheetAnswers(details),
      labels: sheetLabels(details),
      hiddenKeys: hiddenSheetKeys(details),
      customFields: customSheetFields(details),
      codeMap,
    },
  }
}

// Phase 13 Stage 3 Task 3: the same sidebar shows a story's outline instead of a mini-wiki when
// the Writing screen is opened via "Write draft" -- the same items (events plus not-yet-promoted
// beats, in year order) the story's own Timeline tab already builds
// (app/(app)/stories/[code]/page.tsx), read fresh here rather than passed across the navigation.
export type StoryOutlineItem = { code: string; name: string; startYear: number | null; yearLabel: string | null; kind: 'event' | 'beat' }
export type StoryOutlineData = { storyCode: string; storyName: string; items: StoryOutlineItem[] }

export async function getStoryOutlineAction(rawCode: string): Promise<{ ok: boolean; data?: StoryOutlineData; error?: string }> {
  const code = rawCode.trim().toUpperCase()
  const story = await getStoryByCode(code) as { id: number; code: string; name: string } | null
  if (!story) return { ok: false, error: `No story found for ${rawCode}.` }

  const [events, beats] = await Promise.all([
    getEventsForStory(story.id) as Promise<{ code: string; name: string; startYear: number | null; yearLabel: string | null }[]>,
    getBeatsForStory(story.id) as Promise<{ code: string; name: string; startYear: number | null; yearLabel: string | null; state: string }[]>,
  ])

  const items: StoryOutlineItem[] = [
    ...events.map((e) => ({ code: e.code, name: e.name, startYear: e.startYear, yearLabel: e.yearLabel, kind: 'event' as const })),
    ...beats.filter((b) => b.state !== 'promoted').map((b) => ({ code: b.code, name: b.name, startYear: b.startYear, yearLabel: b.yearLabel, kind: 'beat' as const })),
  ].sort((a, b) => (a.startYear ?? Infinity) - (b.startYear ?? Infinity))

  return { ok: true, data: { storyCode: story.code, storyName: story.name, items } }
}
