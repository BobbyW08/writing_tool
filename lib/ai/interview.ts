// Interview mode (step EN5): turns a free-write description into proposals against a record's
// sheet questions. Never writes anything itself -- it only queues ai_proposals rows, same as
// lib/ai/proposals.ts, so every answer still goes through acceptProposalAction one at a time
// (hard rule 1).

import { z } from 'zod'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { buildAiContext, resolveIdForCode } from './context'
import { askAI } from './model'
import type { ProposedValue } from './types'
import type { SheetSection } from '@/lib/sheets/templates'

const INTERVIEW_SYSTEM = `You are helping an author populate a structured sheet on a world-building record from a short free-write description they just typed about it. You are given that free-write text, plus the sheet's own questions, grouped by section, each with its label and an optional hint.

For every question the free-write actually answers, propose a "detail" with a label matching the question's own label exactly, and a value that is a concise answer drawn only from what the free-write actually says or clearly implies. Never invent a name, number, relationship or event that isn't in the text, and skip any question the free-write doesn't really address rather than guessing or padding with boilerplate.

Also list, by its exact section title, every section the free-write didn't meaningfully touch at all -- not a section where only one of several questions went unanswered, but one the free-write never engaged with.

Return at most 12 proposals.`

const interviewSchema = z.object({
  proposals: z.array(z.object({
    label: z.string().min(1).max(80),
    value: z.string().min(1).max(600),
  })).max(12),
  uncoveredSections: z.array(z.string()).max(20),
})

function questionList(sections: SheetSection[]): string {
  return sections
    .map((s) => {
      const lines = s.groups.flatMap((g) => g.fields).map((f) => `- ${f.label}${f.hint ? ` (${f.hint})` : ''}`)
      return `### ${s.title}\n${lines.join('\n')}`
    })
    .join('\n\n')
}

export type InterviewResult = { created: number; uncoveredSections: string[]; error?: string }

export async function generateInterviewProposals(
  code: string,
  freeWriteText: string,
  sections: SheetSection[]
): Promise<InterviewResult> {
  const ctx = await buildAiContext(code)
  if (!ctx) return { created: 0, uncoveredSections: [], error: `No record found for ${code}.` }

  const prompt = `Free-write:\n${freeWriteText.trim()}\n\nSheet questions:\n${questionList(sections)}`

  const { output, model } = await askAI({
    task: 'interview',
    system: INTERVIEW_SYSTEM,
    prompt,
    schema: interviewSchema,
  })

  if (output.proposals.length === 0) return { created: 0, uncoveredSections: output.uncoveredSections }

  const targetId = await resolveIdForCode(ctx.code, ctx.collection)
  if (!targetId) return { created: 0, uncoveredSections: [], error: `${ctx.code} has no row id to attach proposals to.` }

  const contextCodes = [ctx.code, ...ctx.connections.map((c) => c.code)]
  await appDb.insert(schema.aiProposals).values(
    output.proposals.map((p) => ({
      task: 'interview' as const,
      targetCollection: ctx.collection,
      targetId,
      targetCode: ctx.code,
      kind: 'detail' as const,
      fieldLabel: p.label,
      proposedValue: { kind: 'detail', label: p.label, value: p.value } satisfies ProposedValue,
      model,
      contextCodes,
    }))
  )
  return { created: output.proposals.length, uncoveredSections: output.uncoveredSections }
}

// ─── Phase 13 additions ──────────────────────────────────────────────────────────
// One AI-written follow-up question per section title the free-write didn't touch (from
// `uncoveredSections` above), and queuing a direct typed answer to one of those questions as a
// single proposal under that section's own label -- same queue, same accept/reject one at a time
// (hard rule 1). No second AI call is needed to "extract" the answer: the author is answering a
// specific question directly, so the typed text is the proposal value as-is.

const followupSchema = z.object({
  questions: z.array(z.object({ section: z.string(), question: z.string().min(1).max(200) })).max(20),
})

export async function generateInterviewFollowups(
  code: string,
  sectionTitles: string[]
): Promise<{ questions: { section: string; question: string }[]; error?: string }> {
  if (sectionTitles.length === 0) return { questions: [] }
  const ctx = await buildAiContext(code)
  if (!ctx) return { questions: [], error: `No record found for ${code}.` }

  const { output } = await askAI({
    task: 'interview',
    system: 'Write one short, specific follow-up question (our own wording, one sentence, inviting a few sentences in reply) per given sheet section title, so an author who skipped it in their free-write gets asked about it directly. Exactly one question per section given, in the same order, using the section title verbatim in the "section" field.',
    prompt: `Sections to ask about:\n${sectionTitles.join('\n')}`,
    schema: followupSchema,
  })
  return { questions: output.questions }
}

export async function answerInterviewFollowup(
  code: string,
  sectionTitle: string,
  _question: string,
  answer: string
): Promise<InterviewResult> {
  const ctx = await buildAiContext(code)
  if (!ctx) return { created: 0, uncoveredSections: [], error: `No record found for ${code}.` }
  const trimmed = answer.trim()
  if (!trimmed) return { created: 0, uncoveredSections: [] }

  const targetId = await resolveIdForCode(ctx.code, ctx.collection)
  if (!targetId) return { created: 0, uncoveredSections: [], error: `${ctx.code} has no row id to attach proposals to.` }

  const contextCodes = [ctx.code, ...ctx.connections.map((c) => c.code)]
  await appDb.insert(schema.aiProposals).values([{
    task: 'interview' as const,
    targetCollection: ctx.collection,
    targetId,
    targetCode: ctx.code,
    kind: 'detail' as const,
    fieldLabel: sectionTitle,
    proposedValue: { kind: 'detail', label: sectionTitle, value: trimmed } satisfies ProposedValue,
    model: 'direct-answer',
    contextCodes,
  }])
  return { created: 1, uncoveredSections: [] }
}
