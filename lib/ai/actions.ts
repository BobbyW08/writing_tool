'use server'

import { revalidatePath } from 'next/cache'
import { eq, and } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { ensureBuiltinTags } from '@/db/tags'
import { updateDetailsAction, updateFieldAction, updateTagsAction, createRelationshipAction } from '@/lib/world/actions'
import { generateDetailProposals, listPendingProposalsForCode, type PendingProposal } from './proposals'
import { generateInterviewProposals, generateInterviewFollowups, answerInterviewFollowup } from './interview'
import { getEntitySheet, ARCHETYPE_FIELD_NAME, type SheetSection } from '@/lib/sheets/templates'
import { getEntryByCode } from '@/lib/world/queries'
import { PREFIX_TO_SLUG } from '@/lib/codes'
import { generateBeatCards, type BeatCard } from './beats'
import { askAnything } from './ask-anything'
import { runStoryHelper, generateWhatIfWrongCards } from './story-helpers'
import type { HelperKind, WhatIfCard } from './story-helper-kinds'
import { detectRelativeTimingLinks } from './relative-timing'
import { generatePromptAnswers, getPromptById, listPromptGroupsForCollection, type PromptGroup } from './prompts'
import { buildAiContext, resolveIdForCode } from './context'
import type { ProposedValue } from './types'

type DetailRow = { label: string; value: string; inInfobox: boolean; id?: string }
type AnyTable = typeof schema.characters
const TABLE_MAP: Record<string, AnyTable> = {
  characters: schema.characters as unknown as AnyTable,
  locations: schema.locations as unknown as AnyTable,
  items: schema.items as unknown as AnyTable,
  cultures: schema.cultures as unknown as AnyTable,
  factions: schema.factions as unknown as AnyTable,
  races: schema.races as unknown as AnyTable,
  languages: schema.languages as unknown as AnyTable,
  lore: schema.lore as unknown as AnyTable,
  events: schema.events as unknown as AnyTable,
  stories: schema.stories as unknown as AnyTable,
  beats: schema.beats as unknown as AnyTable,
}

async function getDetails(collection: string, id: number): Promise<DetailRow[]> {
  const table = TABLE_MAP[collection]
  if (!table) return []
  const [row] = await appDb.select({ details: table.details }).from(table as never).where(eq(table.id, id)).limit(1)
  return ((row as { details: DetailRow[] | null } | undefined)?.details) ?? []
}

async function getTagIds(collection: string, id: number): Promise<number[]> {
  const table = TABLE_MAP[collection]
  if (!table) return []
  const [row] = await appDb.select({ tagIds: table.tagIds }).from(table as never).where(eq(table.id, id)).limit(1)
  return ((row as { tagIds: number[] | null } | undefined)?.tagIds) ?? []
}

// ─── generateProposalsAction ───────────────────────────────────────────────────
// Keep AI calls few and small: this makes exactly one model call for the given code.
export async function generateProposalsAction(code: string): Promise<{ ok: boolean; created?: number; error?: string }> {
  try {
    const result = await generateDetailProposals(code.trim().toUpperCase())
    if (result.error) return { ok: false, error: result.error }
    revalidatePath('/ai-inbox')
    return { ok: true, created: result.created }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── generateInterviewProposalsAction ────────────────────────────────────────────
// Step EN5: one model call mapping a free-write onto the record's own sheet questions. `sections`
// comes from the already-resolved sheet the page rendered, so this never has to re-derive the
// record's archetype/kind itself.
export async function generateInterviewProposalsAction(
  code: string,
  freeWriteText: string,
  sections: SheetSection[]
): Promise<{ ok: boolean; created?: number; uncoveredSections?: string[]; error?: string }> {
  try {
    const result = await generateInterviewProposals(code.trim().toUpperCase(), freeWriteText, sections)
    if (result.error) return { ok: false, error: result.error }
    revalidatePath('/ai-inbox')
    return { ok: true, created: result.created, uncoveredSections: result.uncoveredSections }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── generateBeatCardsAction ────────────────────────────────────────────────────
// Read-only: returns candidates for the Story Builder's lane to show. Nothing is saved until
// Bobby picks one, which the client then saves with createBeatAction.
export async function generateBeatCardsAction(storyCode: string): Promise<{ ok: boolean; cards?: BeatCard[]; error?: string }> {
  try {
    const result = await generateBeatCards(storyCode)
    if (result.error) return { ok: false, error: result.error }
    return { ok: true, cards: result.cards }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── askAnythingAction ──────────────────────────────────────────────────────────
// Step SB7's "Ask AI anything" chip: one bounded call, Bobby's question plus this record's own
// context, nothing ever written.
export async function askAnythingAction(code: string, question: string): Promise<{ ok: boolean; answer?: string; error?: string }> {
  try {
    const result = await askAnything(code, question)
    if (result.error) return { ok: false, error: result.error }
    return { ok: true, answer: result.answer }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── runStoryHelperAction ────────────────────────────────────────────────────────
// Step B2's six "more helper ideas" chips (Loose ends and open promises, Ripple effects,
// Dialogue and character voice, Pacing and tension, Foreshadowing, What does each character want
// here): same shape as askAnythingAction, a canned question instead of Bobby's own, nothing ever
// written.
export async function runStoryHelperAction(kind: HelperKind, code: string): Promise<{ ok: boolean; answer?: string; error?: string }> {
  try {
    const result = await runStoryHelper(kind, code)
    if (result.error) return { ok: false, error: result.error }
    return { ok: true, answer: result.answer }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── generateWhatIfWrongCardsAction ──────────────────────────────────────────────
// Step B2's "What if it went wrong" chip: read-only, same shape as generateBeatCardsAction.
export async function generateWhatIfWrongCardsAction(storyCode: string): Promise<{ ok: boolean; cards?: WhatIfCard[]; error?: string }> {
  try {
    const result = await generateWhatIfWrongCards(storyCode)
    if (result.error) return { ok: false, error: result.error }
    return { ok: true, cards: result.cards }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── acceptWhatIfCardAction ───────────────────────────────────────────────────────
// Creates the beat through the exact same path as "What happens next" (acceptBeatCardAction), then
// tags it UNK and AI suggested -- "What happens next" itself predates this requirement (step SB7),
// but step B2's own instructions are explicit: "accepted text carries UNK and AI suggested."
export async function acceptWhatIfCardAction(storyId: number, name: string, summary: string): Promise<{ ok: boolean; id?: number; code?: string; error?: string }> {
  const { acceptBeatCardAction } = await import('@/lib/story-builder/popup-actions')
  const result = await acceptBeatCardAction(storyId, name, summary)
  if (!result.ok || !result.id) return result

  const { unkId, aiId } = await ensureBuiltinTags()
  await updateTagsAction('beats', result.id, [unkId, aiId], 'Added by the "What if it went wrong" AI suggestion. Double check before removing UNK.')
  return result
}

// ─── detectRelativeTimingLinksAction ─────────────────────────────────────────────
// Step B3: scans a story's own writing for "N years after/before <event>" phrasing against the
// events already linked to it, and queues a pending ai_proposals row (kind 'relationship') for
// each one found -- nothing is ever written until acceptProposalAction below applies it.
export async function detectRelativeTimingLinksAction(storyCode: string): Promise<{ ok: boolean; created?: number; error?: string }> {
  try {
    const result = await detectRelativeTimingLinks(storyCode)
    if (result.error) return { ok: false, error: result.error }
    if (result.created > 0) revalidatePath('/ai-inbox')
    return { ok: true, created: result.created }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── startInterviewAction ───────────────────────────────────────────────────────
// Phase 13: one model call reading a free-write against the record's own sheet (resolved here by
// collection + archetype, same as the entity page does -- see lib/sheets/templates.ts's
// getEntitySheet), queuing draft proposals exactly like "Ask AI" does (never bulk-applied), and
// reporting which sections it couldn't draw from so the caller can offer follow-up questions.
export async function startInterviewAction(
  code: string,
  freeWrite: string
): Promise<{ ok: boolean; created?: number; uncoveredSections?: string[]; error?: string }> {
  try {
    const upper = code.trim().toUpperCase()
    const collection = PREFIX_TO_SLUG[upper[0]]
    if (!collection) return { ok: false, error: `${code} is not a recognized code.` }
    const doc = await getEntryByCode(collection, upper)
    if (!doc) return { ok: false, error: `No record found for ${code}.` }
    const archetypeField = ARCHETYPE_FIELD_NAME[collection]
    const archetypeValue = archetypeField ? ((doc as Record<string, unknown>)[archetypeField] as string | null) : null
    const sheet = getEntitySheet(collection, archetypeValue)
    if (!sheet) return { ok: false, error: `${collection} has no sheet to interview against.` }

    const result = await generateInterviewProposals(upper, freeWrite, sheet.sections)
    if (result.error) return { ok: false, error: result.error }
    revalidatePath('/ai-inbox')
    return { ok: true, created: result.created, uncoveredSections: result.uncoveredSections }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── getInterviewFollowupsAction ─────────────────────────────────────────────────
export async function getInterviewFollowupsAction(
  code: string,
  sectionTitles: string[]
): Promise<{ ok: boolean; questions?: { section: string; question: string }[]; error?: string }> {
  try {
    const result = await generateInterviewFollowups(code.trim().toUpperCase(), sectionTitles)
    if (result.error) return { ok: false, error: result.error }
    return { ok: true, questions: result.questions }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── answerInterviewFollowupAction ───────────────────────────────────────────────
export async function answerInterviewFollowupAction(
  code: string,
  sectionTitle: string,
  question: string,
  answer: string
): Promise<{ ok: boolean; created?: number; error?: string }> {
  try {
    const result = await answerInterviewFollowup(code.trim().toUpperCase(), sectionTitle, question, answer)
    if (result.error) return { ok: false, error: result.error }
    if (result.created > 0) revalidatePath('/ai-inbox')
    return { ok: true, created: result.created }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── listProposalsForCodeAction ──────────────────────────────────────────────────
// Powers the "Ask AI anywhere" tray on entry pages (step S6): this record's own pending
// proposals only, not the whole inbox.
export async function listProposalsForCodeAction(code: string): Promise<{ ok: boolean; proposals?: PendingProposal[]; error?: string }> {
  try {
    const proposals = await listPendingProposalsForCode(code.trim().toUpperCase())
    return { ok: true, proposals }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── listPromptGroupsAction ──────────────────────────────────────────────────────
export async function listPromptGroupsAction(collection: string): Promise<{ ok: boolean; groups?: PromptGroup[]; error?: string }> {
  try {
    const groups = await listPromptGroupsForCollection(collection)
    return { ok: true, groups }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── answerPromptMyselfAction ────────────────────────────────────────────────────
// Prompts menu, "Answer it myself": adds a blank details row labeled by the prompt, so the
// existing details editor on the page is where Bobby actually writes the answer. A no-op if the
// row already exists (the prompt already has an answer).
export async function answerPromptMyselfAction(
  collection: string,
  id: number,
  detailLabel: string
): Promise<{ ok: boolean; error?: string }> {
  const current = await getDetails(collection, id)
  if (current.some((d) => d.label.trim().toLowerCase() === detailLabel.trim().toLowerCase())) {
    return { ok: true }
  }
  const next = [...current, { label: detailLabel, value: '', inInfobox: false }]
  const result = await updateDetailsAction(collection, id, next)
  if (!result.ok) return { ok: false, error: result.error ?? 'Could not add that row.' }
  revalidatePath(`/${collection}`)
  return { ok: true }
}

// ─── generatePromptOptionsAction ─────────────────────────────────────────────────
// Prompts menu, "Ask AI": one model call for exactly three candidate answers to one question,
// queued as three ai_proposals rows so accepting one goes through the same acceptProposalAction
// as every other proposal (hard rule 1: nothing reaches the record without an explicit accept).
export async function generatePromptOptionsAction(
  code: string,
  promptId: number
): Promise<{ ok: boolean; options?: { id: number; value: string }[]; error?: string }> {
  try {
    const prompt = await getPromptById(promptId)
    if (!prompt) return { ok: false, error: 'That prompt no longer exists.' }

    const upperCode = code.trim().toUpperCase()
    const result = await generatePromptAnswers(upperCode, promptId)
    if (result.error) return { ok: false, error: result.error }
    if (result.answers.length === 0) return { ok: false, error: 'The model returned no answers.' }

    const ctx = await buildAiContext(upperCode)
    if (!ctx) return { ok: false, error: `No record found for ${upperCode}.` }
    const targetId = await resolveIdForCode(ctx.code, ctx.collection)
    if (!targetId) return { ok: false, error: `${ctx.code} has no row id to attach proposals to.` }

    const contextCodes = [ctx.code, ...ctx.connections.map((c) => c.code)]
    const rows = await appDb.insert(schema.aiProposals).values(
      result.answers.map((value) => ({
        task: 'quick_suggestions' as const,
        targetCollection: ctx.collection,
        targetId,
        targetCode: ctx.code,
        kind: 'detail' as const,
        fieldLabel: prompt.detailLabel,
        proposedValue: { kind: 'detail', label: prompt.detailLabel, value } satisfies ProposedValue,
        model: result.model,
        contextCodes,
      }))
    ).returning({ id: schema.aiProposals.id, proposedValue: schema.aiProposals.proposedValue })

    return {
      ok: true,
      options: rows.map((r) => ({ id: r.id, value: (r.proposedValue as { value: string }).value })),
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ─── rejectProposalAction ───────────────────────────────────────────────────────
export async function rejectProposalAction(id: number): Promise<{ ok: boolean; error?: string }> {
  const rows = await appDb.update(schema.aiProposals)
    .set({ state: 'rejected', resolvedAt: new Date() })
    .where(and(eq(schema.aiProposals.id, id), eq(schema.aiProposals.state, 'pending')))
    .returning()
  if (!rows[0]) return { ok: false, error: 'This proposal was already handled.' }
  revalidatePath('/ai-inbox')
  return { ok: true }
}

// ─── acceptProposalAction ───────────────────────────────────────────────────────
// Applies the proposal through the same write functions as everything else (updateDetailsAction /
// updateFieldAction), so the link index stays in sync, then tags the record UNK and AI suggested
// (plan decision 6). Nothing here is applied without this explicit accept.
export async function acceptProposalAction(id: number): Promise<{ ok: boolean; error?: string }> {
  const claimed = await appDb.update(schema.aiProposals)
    .set({ state: 'accepted', resolvedAt: new Date() })
    .where(and(eq(schema.aiProposals.id, id), eq(schema.aiProposals.state, 'pending')))
    .returning()
  const proposal = claimed[0]
  if (!proposal) return { ok: false, error: 'This proposal was already handled.' }

  try {
    const value = proposal.proposedValue as ProposedValue

    if (value.kind === 'relationship') {
      // Creates its own row (a relationship, not the target event), so it tags that new row
      // directly rather than falling into the generic collection/targetId tagging below.
      const created = await createRelationshipAction(value.fromCode, value.toCode, value.type, undefined, undefined, undefined, value.offsetYears)
      if (!created.ok || !created.id) throw new Error(created.error ?? 'Could not save that relationship.')
      const { unkId, aiId } = await ensureBuiltinTags()
      await updateTagsAction('relationships', created.id, [unkId, aiId], `Added by the AI relative-timing check. Quote: "${value.quote}". Double check before removing UNK.`)
    } else {
      const collection = proposal.targetCollection
      const targetId = proposal.targetId
      if (!collection || !targetId) throw new Error('This proposal has no target record.')

      if (value.kind === 'detail') {
        const current = await getDetails(collection, targetId)
        const idx = current.findIndex((d) => d.label.trim().toLowerCase() === value.label.trim().toLowerCase())
        const next = idx >= 0
          ? current.map((d, i) => (i === idx ? { ...d, value: `${d.value}\n\n${value.value}` } : d))
          : [...current, { label: value.label, value: value.value, inInfobox: false }]
        const result = await updateDetailsAction(collection, targetId, next)
        if (!result.ok) throw new Error(result.error ?? 'Could not save that detail.')
      } else if (value.kind === 'field') {
        const result = await updateFieldAction(collection, targetId, value.field, value.value)
        if (!result.ok) throw new Error(result.error ?? 'Could not save that field.')
      } else {
        throw new Error('Beat proposals need the beats collection, which step S5 adds.')
      }

      const { unkId, aiId } = await ensureBuiltinTags()
      const existingTags = await getTagIds(collection, targetId)
      const nextTags = Array.from(new Set([...existingTags, unkId, aiId]))
      await updateTagsAction(collection, targetId, nextTags, 'Added by AI suggestion. Double check before removing UNK.')
    }
  } catch (err) {
    await appDb.update(schema.aiProposals)
      .set({ state: 'pending', resolvedAt: null })
      .where(eq(schema.aiProposals.id, id))
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }

  revalidatePath('/ai-inbox')
  if (proposal.targetCollection) revalidatePath(`/${proposal.targetCollection}`)
  return { ok: true }
}
