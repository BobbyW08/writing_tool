// Phase 13 Stage 7: "AI proposes role-tags in the sidebar after a save; can also be built by
// hand." Attaching an event to an arc with a role is already a fully manual, hand-built path
// (AR4's event edit view) -- this is the AI-assist half of that same feature: look at an arc's
// claim and the events already attached to it, and suggest a role for each, queued the same way
// as every other AI proposal (hard rule 1 -- never written until Bobby accepts it).

import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { askAI } from './model'
import { getArcEventsForRoleCheck } from '@/lib/arcs/queries'
import type { ProposedValue } from './types'

const ROLE_VALUES = ['setup', 'pressure', 'choice', 'cost', 'echo', 'turn'] as const

const ROLE_SYSTEM = `You help an author of a fictional world read the shape of one narrative arc -- where a character or place stands on the arc's claim, and what it costs them.

Each event already attached to the arc plays one of six roles in that claim:
- setup: establishes the stakes or situation the arc will test
- pressure: tightens the stakes, raises the cost of staying the same
- choice: the character or place actually decides or acts
- cost: what that choice costs, the price paid for it
- echo: a later event showing the consequence or resonance of the choice
- turn: a reversal, or a change in the arc's direction

You are given the arc's claim and every event currently attached to it, each with its current role and whatever text is recorded about it. Propose a role for each event, grounded only in what's actually given here -- never invent a plot detail not already recorded. A brief reason (one short sentence) for each. Only propose an event whose role you think should actually change from its current one; skip any event that already reads right.`

const roleSchema = z.object({
  proposals: z.array(z.object({
    eventCode: z.string(),
    role: z.enum(ROLE_VALUES),
    reason: z.string().min(1).max(200),
  })).max(20),
})

export type GenerateResult = { created: number; error?: string }

export async function generateArcRoleProposals(arcCode: string): Promise<GenerateResult> {
  const upper = arcCode.trim().toUpperCase()
  const [arc] = await appDb.select().from(schema.arcs).where(eq(schema.arcs.code, upper)).limit(1)
  if (!arc) return { created: 0, error: `No arc found for ${upper}.` }

  const events = await getArcEventsForRoleCheck(arc.id)
  if (events.length === 0) return { created: 0, error: 'This arc has no events attached yet.' }

  const prompt = [
    `Arc: ${arc.name}`,
    arc.claim ? `Claim: ${arc.claim}` : 'Claim: (not written yet)',
    '',
    'Events currently in this arc:',
    ...events.map((e) => {
      const bits = [`current role: ${e.role}`]
      if (e.summary) bits.push(`summary: ${e.summary}`)
      if (e.whatHappened) bits.push(`what happened: ${e.whatHappened}`)
      return `- ${e.code} "${e.name}"${e.startYear != null ? ` (Y${e.startYear})` : ''} -- ${bits.join('; ')}`
    }),
  ].join('\n')

  const { output, model } = await askAI({ task: 'deep_suggestions', system: ROLE_SYSTEM, prompt, schema: roleSchema })
  if (output.proposals.length === 0) return { created: 0 }

  const byCode = new Map(events.map((e) => [e.code, e]))
  const toInsert = output.proposals
    .filter((p) => {
      const e = byCode.get(p.eventCode)
      return e && e.role !== p.role
    })
    .map((p) => {
      const e = byCode.get(p.eventCode)!
      return {
        task: 'deep_suggestions' as const,
        targetCollection: 'arcs',
        targetId: arc.id,
        targetCode: arc.code,
        kind: 'arc_role' as const,
        fieldLabel: e.code,
        proposedValue: { kind: 'arc_role', eventCode: e.code, eventName: e.name, role: p.role, reason: p.reason } satisfies ProposedValue,
        model,
        contextCodes: [arc.code, e.code],
      }
    })
  if (toInsert.length === 0) return { created: 0 }

  await appDb.insert(schema.aiProposals).values(toInsert)
  return { created: toInsert.length }
}
