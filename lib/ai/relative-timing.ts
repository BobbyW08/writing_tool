// Step B3: "Relative timing" check (plan, Writing continuity check features: "'Two years after
// the arrival' can only be tracked if the link is a recorded relationship between events. The
// check proposes recording it when it finds one."). Scoped to a story's own writing and the
// events already connected to it in the link index -- never invents a code, and every quote is
// verified verbatim against the writing before a proposal is queued (hard rule 1's standard).
// Unlike the continuity check's own new_record/new_detail writes, this never applies itself: it
// only queues a pending ai_proposals row (kind 'relationship'), accepted or rejected from the
// same inbox as every other AI proposal (lib/ai/actions.ts's acceptProposalAction).

import { z } from 'zod'
import { eq, and, inArray } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { buildAiContext, resolveIdForCode } from './context'
import { verbatim } from '@/lib/continuity/text'
import { askAI } from './model'
import type { AiTask, ProposedValue } from './types'

const SYSTEM = `You help an author track relative timing between events in their story. You are given the story's own writing and a list of events already connected to this story, each with its code and name.

Find sentences that state one of these events happened a specific number of years before or after another -- phrases like "two years after the arrival" or "three years before the Collapse". Only reference event codes from the provided list; never invent one, never guess at an event not in the list, and never reference the same event twice in one finding. The quote must be copied exactly, word for word, from the writing you were given -- do not paraphrase it.

Return at most 5 findings. If you find nothing like this, return none.`

const timingSchema = z.object({
  findings: z.array(z.object({
    laterCode: z.string().min(1).max(10),
    earlierCode: z.string().min(1).max(10),
    offsetYears: z.number().int().positive().max(5000),
    quote: z.string().min(1).max(300),
  })).max(5),
})

export type TimingDetectResult = { created: number; error?: string }

// Concatenates a story's own draft/canon writing (never Set aside, same exclusion buildAiContext
// uses elsewhere) -- the check reads this text, never the record fields.
async function writingTextForStory(storyId: number): Promise<string> {
  const rows = await appDb.select({ plainText: schema.writing.plainText, canonState: schema.writing.canonState })
    .from(schema.writing).where(eq(schema.writing.storyId, storyId))
  return rows
    .filter((r) => r.canonState !== 'set_aside' && r.plainText)
    .map((r) => r.plainText as string)
    .join('\n\n')
}

export async function detectRelativeTimingLinks(storyCode: string, task: AiTask = 'quick_suggestions'): Promise<TimingDetectResult> {
  const upper = storyCode.trim().toUpperCase()
  const ctx = await buildAiContext(upper)
  if (!ctx || ctx.collection !== 'stories') return { created: 0, error: `No story found for ${storyCode}.` }

  const storyId = await resolveIdForCode(ctx.code, 'stories')
  if (!storyId) return { created: 0, error: `${ctx.code} has no row id.` }

  const knownEvents = ctx.connections.filter((c) => c.collection === 'events')
  if (knownEvents.length < 2) return { created: 0 }

  const text = await writingTextForStory(storyId)
  if (!text.trim()) return { created: 0 }

  const eventList = knownEvents.map((e) => `${e.code} ${e.name}`).join('\n')
  const prompt = `Events already connected to this story:\n${eventList}\n\nThe story's writing:\n${text}`

  const { output, model } = await askAI({ task, system: SYSTEM, prompt, schema: timingSchema })
  if (output.findings.length === 0) return { created: 0 }

  const knownCodes = new Set(knownEvents.map((e) => e.code))
  const verified = output.findings.filter((f) =>
    f.laterCode !== f.earlierCode &&
    knownCodes.has(f.laterCode) &&
    knownCodes.has(f.earlierCode) &&
    verbatim(text, f.quote) !== null
  )
  if (verified.length === 0) return { created: 0 }

  // Skip anything already recorded with this exact offset -- nothing to propose.
  const existing = await appDb.select({ fromCode: schema.relationships.fromCode, toCode: schema.relationships.toCode, offsetYears: schema.relationships.offsetYears })
    .from(schema.relationships)
    .where(and(eq(schema.relationships.type, 'follows'), inArray(schema.relationships.fromCode, verified.map((f) => f.laterCode))))
  const already = new Set(existing.filter((e) => e.offsetYears != null).map((e) => `${e.fromCode}|${e.toCode}|${e.offsetYears}`))

  const toQueue = verified.filter((f) => !already.has(`${f.laterCode}|${f.earlierCode}|${f.offsetYears}`))
  if (toQueue.length === 0) return { created: 0 }

  // Also skip a finding that duplicates a proposal already pending from an earlier run.
  const pending = await appDb.select({ proposedValue: schema.aiProposals.proposedValue })
    .from(schema.aiProposals)
    .where(and(eq(schema.aiProposals.kind, 'relationship'), eq(schema.aiProposals.state, 'pending')))
  const pendingKeys = new Set(
    pending.map((p) => p.proposedValue as ProposedValue)
      .filter((v): v is Extract<ProposedValue, { kind: 'relationship' }> => v.kind === 'relationship')
      .map((v) => `${v.fromCode}|${v.toCode}|${v.offsetYears}`)
  )
  const fresh = toQueue.filter((f) => !pendingKeys.has(`${f.laterCode}|${f.earlierCode}|${f.offsetYears}`))
  if (fresh.length === 0) return { created: 0 }

  const targetIds = new Map<string, number>()
  for (const f of fresh) {
    if (targetIds.has(f.laterCode)) continue
    const id = await resolveIdForCode(f.laterCode, 'events')
    if (id) targetIds.set(f.laterCode, id)
  }

  const rows = fresh
    .filter((f) => targetIds.has(f.laterCode))
    .map((f) => ({
      task,
      targetCollection: 'events',
      targetId: targetIds.get(f.laterCode)!,
      targetCode: f.laterCode,
      kind: 'relationship' as const,
      fieldLabel: 'Relative timing',
      proposedValue: {
        kind: 'relationship', fromCode: f.laterCode, toCode: f.earlierCode, type: 'follows', offsetYears: f.offsetYears, quote: f.quote,
      } satisfies ProposedValue,
      model,
      contextCodes: [ctx.code, f.laterCode, f.earlierCode],
    }))
  if (rows.length === 0) return { created: 0 }

  await appDb.insert(schema.aiProposals).values(rows)
  return { created: rows.length }
}
