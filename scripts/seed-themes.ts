// Loads the step AR seed themes (traveler-wiki-build-plan.md, "Story architecture", "Seed themes")
// into the themes table, wiring each pair's inverseThemeId both ways. Upserts on name, so re-running
// it is safe and never duplicates rows (hard rule 8's spirit, applied to seed data).
//
// Run after migration 0018_groovy_taskmaster.sql is applied:
//   npx tsx --env-file=.env.local scripts/seed-themes.ts

import { eq } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { assignNextCode, slugify } from '@/db/codes'
import { syncLinksForRecord } from '@/lib/graph/sync'

const SEED = [
  { name: 'Development', inverseName: 'Stagnation', strand: 'development', question: 'Do people learn, repair, and pass things on, or repeat the same mistake?' },
  { name: 'Stagnation', inverseName: 'Development', strand: 'development', question: 'Do people repeat the same mistake instead of learning, repairing, and passing things on?' },
  { name: 'Decency', inverseName: 'Cruelty or expedience', strand: 'decency', question: 'Do people hold to mercy and honesty when it costs them?' },
  { name: 'Cruelty or expedience', inverseName: 'Decency', strand: 'decency', question: 'Do people abandon mercy and honesty when it costs them?' },
  { name: 'Hunger', inverseName: null, strand: 'pressure', question: 'Who eats first?' },
  { name: 'Restriction', inverseName: null, strand: 'pressure', question: 'Who is allowed to earn, trade, and travel?' },
  { name: 'Belonging', inverseName: null, strand: 'pressure', question: 'Who counts as one of us, and who gets left behind?' },
] as const

async function upsertTheme(name: string, strand: string, question: string): Promise<number> {
  const [existing] = await appDb.select({ id: schema.themes.id }).from(schema.themes)
    .where(eq(schema.themes.name, name)).limit(1)
  if (existing) {
    await appDb.update(schema.themes).set({ strand, question, updatedAt: new Date() })
      .where(eq(schema.themes.id, existing.id))
    return existing.id
  }
  const code = await assignNextCode('Z')
  const slug = `${slugify(name)}-${code.toLowerCase()}`
  const [row] = await appDb.insert(schema.themes)
    .values({ code, slug, name, strand, question, status: 'locked' })
    .returning({ id: schema.themes.id })
  return row.id
}

async function main() {
  const idByName = new Map<string, number>()
  for (const seed of SEED) {
    const id = await upsertTheme(seed.name, seed.strand, seed.question)
    idByName.set(seed.name, id)
  }

  let paired = 0
  for (const seed of SEED) {
    if (!seed.inverseName) continue
    const id = idByName.get(seed.name)!
    const inverseId = idByName.get(seed.inverseName)!
    await appDb.update(schema.themes).set({ inverseThemeId: inverseId }).where(eq(schema.themes.id, id))
    paired++
  }

  for (const id of idByName.values()) await syncLinksForRecord('themes', id)

  console.log(`themes: ${idByName.size} upserted, ${paired} inverse links set.`)
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
