'use server'

// Phase 13 Stage 3: server actions behind the Story Builder's Interview Mode overlay
// (components/story-interview-overlay.tsx). getInterviewTurnAction asks for the next question;
// answerInterviewTurnAction saves whatever Bobby answered (typed or one of the 3 suggestions) as a
// beat on the story, the same createBeatAction every other beat-creation path uses (hard rule 10),
// then runs the relative-timing check in the background -- absorbing the old "Check relative
// timing" button, since every accepted answer is a new chance for a "N years after X" phrase to
// show up in the story's own summary/notes.

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { createBeatAction, updateTagsAction } from '@/lib/world/actions'
import { ensureBuiltinTags } from '@/db/tags'
import { generateInterviewTurn, type InterviewTurnMode, type InterviewTurn } from '@/lib/ai/story-interview'
import { detectRelativeTimingLinks } from '@/lib/ai/relative-timing'

export async function getInterviewTurnAction(
  storyCode: string,
  mode: InterviewTurnMode,
  askedAlready: string[]
): Promise<{ ok: boolean; turn?: InterviewTurn; error?: string }> {
  try {
    const result = await generateInterviewTurn(storyCode, mode, askedAlready)
    if (result.error || !result.turn) return { ok: false, error: result.error ?? 'Could not get a question.' }
    return { ok: true, turn: result.turn }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function answerInterviewTurnAction(
  storyId: number,
  storyCode: string,
  question: string,
  answerText: string,
  pickedSuggestion: boolean
): Promise<{ ok: boolean; code?: string; error?: string }> {
  const trimmed = answerText.trim()
  if (!trimmed) return { ok: false, error: 'Nothing to save.' }

  try {
    const existing = await appDb.select({ order: schema.beats.order }).from(schema.beats).where(eq(schema.beats.storyId, storyId))
    const nextOrder = existing.length ? Math.max(...existing.map((b) => b.order)) + 1 : 0
    const result = await createBeatAction({ storyId, name: question, summary: trimmed, order: nextOrder })
    if (result.error) return { ok: false, error: result.error }

    // Hard rule 13: an unedited AI-suggested answer is a guess until Bobby double-checks it, same
    // as the old "what if it went wrong" cards. An edited or freely typed answer is his own words.
    if (pickedSuggestion && result.id) {
      const { unkId, aiId } = await ensureBuiltinTags()
      await updateTagsAction('beats', result.id, [unkId, aiId], 'Added by Interview Mode\'s AI-suggested answer. Double check before removing UNK.')
    }

    // Best-effort, never blocks the answer from saving.
    try { await detectRelativeTimingLinks(storyCode) } catch { /* nothing to surface here */ }

    revalidatePath('/story-builder')
    return { ok: true, code: result.code }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
