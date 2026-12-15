'use server'

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { createEntityAction } from '@/lib/world/actions'

export async function createItemIdeaAction(data: {
  name: string
  note?: string | null
  characterId?: number | null
  locationId?: number | null
  storyId?: number | null
}): Promise<{ ok: boolean; id?: number; error?: string }> {
  const name = data.name.trim()
  if (!name) return { ok: false, error: 'Name is required.' }
  const [row] = await appDb.insert(schema.itemIdeas).values({
    name,
    note: data.note ?? null,
    characterId: data.characterId ?? null,
    locationId: data.locationId ?? null,
    storyId: data.storyId ?? null,
  }).returning({ id: schema.itemIdeas.id })
  revalidatePath('/ideas')
  return { ok: true, id: row.id }
}

export async function updateItemIdeaAction(
  id: number,
  field: 'name' | 'note' | 'characterId' | 'locationId' | 'storyId',
  value: string | number | null,
): Promise<{ ok: boolean; error?: string }> {
  await appDb.update(schema.itemIdeas).set({ [field]: value, updatedAt: new Date() }).where(eq(schema.itemIdeas.id, id))
  revalidatePath('/ideas')
  return { ok: true }
}

export async function deleteItemIdeaAction(id: number): Promise<{ ok: boolean }> {
  await appDb.delete(schema.itemIdeas).where(eq(schema.itemIdeas.id, id))
  revalidatePath('/ideas')
  return { ok: true }
}

// Graduates a pinboard idea into a real, coded record: a lore row tagged category = 'item'
// (lib/sheets/templates.ts's LORE_ARCHETYPES, mirroring how 'motif' is reserved). Bobby is making
// an explicit, deliberate call here, not an automatic best guess, so this does not apply the UNK
// tag (hard rule 13 covers guesses the app made on its own, not a choice he just clicked).
export async function promoteItemIdeaAction(ideaId: number): Promise<{ ok: boolean; code?: string; error?: string }> {
  const [idea] = await appDb.select().from(schema.itemIdeas).where(eq(schema.itemIdeas.id, ideaId)).limit(1)
  if (!idea) return { ok: false, error: 'Idea not found.' }
  if (idea.promotedToLoreId) return { ok: false, error: 'Already promoted.' }

  const result = await createEntityAction('lore', {
    name: idea.name,
    body: idea.note ?? null,
    category: 'item',
    status: 'in_development',
  })
  if (result.error || !result.id) return { ok: false, error: result.error ?? 'Could not create the lore entry.' }

  await appDb.update(schema.itemIdeas).set({ state: 'promoted', promotedToLoreId: result.id, updatedAt: new Date() }).where(eq(schema.itemIdeas.id, ideaId))
  revalidatePath('/ideas')
  return { ok: true, code: result.code }
}
