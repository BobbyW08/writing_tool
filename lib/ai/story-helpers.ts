// The Story Builder's "more helper ideas" chips (step B2; plan's "More helper ideas" list under
// Story Builder, the six still unbuilt after SB7's "Ask AI anything"). Same shape as askAnything:
// one bounded call per click, this record's own AI context (plus extra grounding some chips need:
// the claims ledger for loose ends, a second link-index hop for ripple effects), a schema-checked
// answer, nothing ever written. "What if it went wrong" is the one chip whose results become beats
// (plan: "alternate outlines as beats, never scenes"), so it keeps its own card shape, matching
// lib/ai/beats.ts's generateBeatCards rather than the plain-answer shape the rest share.

import { z } from 'zod'
import { eq, asc, inArray } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { buildAiContext, formatContextForPrompt, resolveIdForCode } from './context'
import { getGraphFromCode } from '@/lib/graph/queries'
import { askAI } from './model'
import type { AiTask } from './types'
import { HELPER_KINDS, HELPER_LABELS, type HelperKind, type WhatIfCard } from './story-helper-kinds'

export { HELPER_KINDS, HELPER_LABELS, type HelperKind, type WhatIfCard }

const HELPER_SYSTEM: Record<HelperKind, string> = {
  loose_ends: `You help an author track loose ends in a story they are writing. You are given the record's own recorded facts and connections, each labeled with its standing, plus a ledger of specific claims (promises, debts, motivations, and what characters know) drawn from the writing itself. Point out promises made and not yet kept, open questions, and threads that have gone quiet, grounded only in what you were given. Never contradict anything marked Locked canon or UNK, and never write prose meant to be read as the story itself.`,
  ripple_effects: `You help an author think through the consequences of a choice in their story. You are given the record's own facts and connections, including a second hop further out through the link index (what those connections are themselves connected to). Point out who and what would be affected if this choice happened, and how, grounded only in what you were given. Never contradict anything marked Locked canon or UNK, and never write prose meant to be read as the story itself.`,
  dialogue_voice: `You help an author keep a character's dialogue consistent with how they have spoken before. You are given the record's own facts and connections. Point out what is distinctive about how the characters involved speak (word choice, rhythm, what they avoid saying), and anything that risks sounding off-voice here, grounded only in what you were given. Never write new dialogue or any prose meant to be read as the story itself -- only notes on voice.`,
  pacing_tension: `You help an author read the pacing and tension of a piece they are writing. You are given the record's own facts and connections. Point out where tension could rise or fall, and whether the pacing implied by what is recorded serves the moment, grounded only in what you were given. Never write prose meant to be read as the story itself -- only notes on pacing and tension.`,
  foreshadowing: `You help an author plant foreshadowing for events that are already recorded as happening later. You are given the record's own facts and connections, including later events linked to it. Point out specific, concrete places to plant a hint for a known later event, naming the event by its code, grounded only in what you were given. Never write prose meant to be read as the story itself -- only where and what to hint at.`,
  character_wants: `You help an author stay clear on what each character wants in a moment of their story. You are given the record's own facts and connections. For each character involved, name what they want here and what they are willing to do about it, grounded only in what you were given. Never write prose meant to be read as the story itself -- only notes on their wants.`,
}

const helperAnswerSchema = z.object({ answer: z.string().min(1).max(2000) })

// Loose ends: the claims ledger (step S7) for every writing record under this story -- promises,
// debts, motivations and what each character knows are already captured there per-claim, so this
// reads that instead of re-deriving it from the record's own fields.
async function claimsLedgerText(storyCode: string): Promise<string> {
  const storyId = await resolveIdForCode(storyCode, 'stories')
  if (!storyId) return ''
  const writingRows = await appDb.select({ id: schema.writing.id })
    .from(schema.writing).where(eq(schema.writing.storyId, storyId))
  if (writingRows.length === 0) return ''

  const rows = await appDb.select({
    fieldLabel: schema.claims.fieldLabel,
    quote: schema.claims.quote,
    impliedValue: schema.claims.impliedValue,
    kind: schema.claims.kind,
  }).from(schema.claims).where(inArray(schema.claims.writingId, writingRows.map((w) => w.id))).limit(40)
  if (rows.length === 0) return ''

  const lines = rows.map((r) => `- [${r.kind}] ${r.fieldLabel}: "${r.quote}" (implies: ${r.impliedValue})`)
  return `\n\nClaims recorded from this story's own writing:\n${lines.join('\n')}`
}

// Ripple effects: walks the link index two hops out (lib/graph/queries.ts's getGraphFromCode,
// already used by the node map), capped well under its own GRAPH_NODE_CAP so the prompt stays
// bounded (hard limit: keep AI calls few and small).
async function rippleText(code: string): Promise<string> {
  const graph = await getGraphFromCode(code, { depth: 2 })
  const extra = graph.nodes.filter((n) => n.code !== code).slice(0, 25)
  if (extra.length === 0) return ''
  const lines = extra.map((n) => `- ${n.code} ${n.name} (${n.collection})`)
  return `\n\nAlso reachable through the link index, up to two hops out:\n${lines.join('\n')}`
}

export async function runStoryHelper(
  kind: HelperKind,
  code: string,
  task: AiTask = 'quick_suggestions'
): Promise<{ answer?: string; error?: string }> {
  const upper = code.trim().toUpperCase()
  const ctx = await buildAiContext(upper)
  if (!ctx) return { error: `No record found for ${code}.` }

  const extra = kind === 'loose_ends' ? await claimsLedgerText(upper)
    : kind === 'ripple_effects' ? await rippleText(upper)
    : ''

  const prompt = `${formatContextForPrompt(ctx)}${extra}`
  const { output } = await askAI({ task, system: HELPER_SYSTEM[kind], prompt, schema: helperAnswerSchema })
  return { answer: output.answer }
}

// "What if it went wrong" -- the one chip whose proposals become beats, same shape and bounds as
// generateBeatCards (up to 3 cards, name + one or two sentence summary, no scenes or dialogue).
const WHAT_IF_WRONG_SYSTEM = `You help an author stress-test a choice in their story. You are given the story's own recorded facts and connections, and the beats already planned for it, in order.

Propose up to 3 different ways this could go wrong: a complication, a betrayal, a cost nobody planned for. Each is a short alternate beat: a name (a few words) and a summary of one or two sentences describing what happens, not how it reads. Never write a scene, a line of dialogue, or any prose meant to be read as the story itself -- only what could go wrong. Never contradict anything marked Locked canon or UNK.`

const whatIfWrongSchema = z.object({
  cards: z.array(z.object({
    name: z.string().min(1).max(80),
    summary: z.string().min(1).max(500),
  })).max(3),
})

export async function generateWhatIfWrongCards(
  storyCode: string,
  task: AiTask = 'quick_suggestions'
): Promise<{ cards: WhatIfCard[]; error?: string }> {
  const upper = storyCode.trim().toUpperCase()
  const ctx = await buildAiContext(upper)
  if (!ctx || ctx.collection !== 'stories') return { cards: [], error: `No story found for ${storyCode}.` }

  const storyId = await resolveIdForCode(ctx.code, 'stories')
  const existingBeats = storyId
    ? await appDb.select({ name: schema.beats.name, summary: schema.beats.summary })
        .from(schema.beats).where(eq(schema.beats.storyId, storyId)).orderBy(asc(schema.beats.order))
    : []
  const beatsText = existingBeats.length
    ? existingBeats.map((b, i) => `${i + 1}. ${b.name}${b.summary ? ` — ${b.summary}` : ''}`).join('\n')
    : '(no beats planned yet)'

  const prompt = `${formatContextForPrompt(ctx)}\n\nBeats planned so far, in order:\n${beatsText}`
  const { output } = await askAI({ task, system: WHAT_IF_WRONG_SYSTEM, prompt, schema: whatIfWrongSchema })
  return { cards: output.cards }
}
