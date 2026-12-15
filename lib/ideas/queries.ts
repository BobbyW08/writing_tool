import { eq, isNull } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'

export type ItemIdea = {
  id: number
  name: string
  note: string | null
  characterId: number | null
  locationId: number | null
  storyId: number | null
  state: string
  promotedToLoreId: number | null
  createdAt: Date
  updatedAt: Date
}

export async function getOpenItemIdeas(): Promise<ItemIdea[]> {
  return appDb.select().from(schema.itemIdeas).where(isNull(schema.itemIdeas.promotedToLoreId)).orderBy(schema.itemIdeas.createdAt)
}

// Tag pickers on the pinboard only need a name to show and an id to filter by.
export async function getIdeaTagOptions() {
  const [characters, locations, stories] = await Promise.all([
    appDb.select({ id: schema.characters.id, name: schema.characters.name }).from(schema.characters),
    appDb.select({ id: schema.locations.id, name: schema.locations.name }).from(schema.locations),
    appDb.select({ id: schema.stories.id, name: schema.stories.name }).from(schema.stories),
  ])
  return { characters, locations, stories }
}

export async function getPromotedLoreCode(loreId: number): Promise<string | null> {
  const [row] = await appDb.select({ code: schema.lore.code }).from(schema.lore).where(eq(schema.lore.id, loreId)).limit(1)
  return row?.code ?? null
}
