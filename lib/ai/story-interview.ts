// Phase 13 Stage 3: the Story Builder's Interview Mode overlay. Replaces the box popup's
// StoryAiPanel (what happens next / what if it went wrong / ask anything / the six helper chips)
// with one question-at-a-time loop: a short AI-written question (grounded in the story's own
// recorded facts, connections and beats so far, same context-building lib/ai/beats.ts and
// lib/ai/story-helpers.ts already use), plus 3 distinct short candidate answers Bobby can pick
// from or ignore in favor of typing his own. An accepted answer becomes a beat
// (lib/story-builder/interview-actions.ts), never prose (hard rule 1).

import { z } from 'zod'
import { eq, asc } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { buildAiContext, formatContextForPrompt, resolveIdForCode } from './context'
import { askAI } from './model'
import type { AiTask } from './types'

export type InterviewTurnMode = 'followup' | 'whatif'
export type InterviewTurn = { question: string; suggestedAnswers: [string, string, string] }

const TURN_SYSTEM: Record<InterviewTurnMode, string> = {
  followup: `You are interviewing an author about what happens next in their story, one question at a time. You are given the story's own recorded facts and connections, each labeled with its standing, the beats already planned for it in order, and the questions you've already asked this session (never ask one of those again, or a close paraphrase of one).

Ask exactly one short, specific question about what happens next -- grounded only in what you were given, never inventing a name, place or event not already in the story. Then propose exactly 3 short, distinct candidate answers to your own question (a sentence or two each, varied in direction or tone), as options the author can pick or ignore in favor of their own answer. Never write a scene, dialogue, or any prose meant to be read as the story itself -- only the question and the candidate answers. Never contradict anything marked Locked canon or UNK.`,
  whatif: `You are interviewing an author about what could go wrong in their story, one question at a time. You are given the story's own recorded facts and connections, each labeled with its standing, the beats already planned for it in order, and the questions you've already asked this session (never ask one of those again, or a close paraphrase of one).

Ask exactly one short "what if..." question stress-testing a choice already in the story -- a complication, a betrayal, a cost nobody planned for -- grounded only in what you were given. Then propose exactly 3 short, distinct candidate answers to your own question (a sentence or two each), as options the author can pick or ignore in favor of their own answer. Never write a scene, dialogue, or any prose meant to be read as the story itself -- only the question and the candidate answers. Never contradict anything marked Locked canon or UNK.`,
}

const turnSchema = z.object({
  question: z.string().min(1).max(200),
  suggestedAnswers: z.array(z.string().min(1).max(300)).length(3),
})

export async function generateInterviewTurn(
  storyCode: string,
  mode: InterviewTurnMode,
  askedAlready: string[],
  task: AiTask = 'quick_suggestions'
): Promise<{ turn?: InterviewTurn; error?: string }> {
  const upper = storyCode.trim().toUpperCase()
  const ctx = await buildAiContext(upper)
  if (!ctx || ctx.collection !== 'stories') return { error: `No story found for ${storyCode}.` }

  const storyId = await resolveIdForCode(ctx.code, 'stories')
  const existingBeats = storyId
    ? await appDb.select({ name: schema.beats.name, summary: schema.beats.summary })
        .from(schema.beats).where(eq(schema.beats.storyId, storyId)).orderBy(asc(schema.beats.order))
    : []
  const beatsText = existingBeats.length
    ? existingBeats.map((b, i) => `${i + 1}. ${b.name}${b.summary ? ` — ${b.summary}` : ''}`).join('\n')
    : '(no beats planned yet)'
  const askedText = askedAlready.length
    ? askedAlready.map((q) => `- ${q}`).join('\n')
    : '(none yet this session)'

  const prompt = `${formatContextForPrompt(ctx)}\n\nBeats planned so far, in order:\n${beatsText}\n\nQuestions already asked this session, do not repeat:\n${askedText}`

  const { output } = await askAI({ task, system: TURN_SYSTEM[mode], prompt, schema: turnSchema })
  return { turn: { question: output.question, suggestedAnswers: output.suggestedAnswers as [string, string, string] } }
}
