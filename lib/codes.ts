// One place that defines every ID prefix. C10 = Character 10, L4 = Location 4, S12 = Story 12, and so on.
// Codes are permanent: they never change and are never reused, even if an entry is renamed or deleted.

export const ENTITY_PREFIXES = {
  characters: 'C',
  locations: 'L',
  events: 'E',
  // 'items' (prefix I) was retired in Phase 13 Stage 5 -- every item row moved into lore (category
  // = 'item'). Old I-codes still resolve via code_history (hard rule 6); 'I' stays in
  // CODE_PREFIX_CHARS below for that, but no new I-code is ever assigned again.
  factions: 'F', // groups of people. Many factions can sit inside one culture.
  cultures: 'U', // a people, their customs, beliefs and way of life
  races: 'R',
  languages: 'G',
  lore: 'K',
  stories: 'S', // story ideas, and the finished stories they grow into
  writing: 'W', // chapters, scenes and snippets: the actual prose
  eras: 'Y', // spans of years on the timeline (step W2)
  // 'maps' (M), 'map-pins' (P) and 'chronicles' (H) were retired in Phase 14: removed along with
  // every route/component that used them (item 10), then the DB tables themselves dropped (item
  // 11) -- unlike 'items' above, nothing migrated to another collection, so old M/P/H codes in
  // existing prose just render as plain text now (hard rule 9), never a broken link. 'M', 'P' and
  // 'H' are dropped from CODE_PREFIX_CHARS below for the same reason: no record a code starting
  // with one of those letters could ever resolve to.
  boards: 'D', // saved node maps, trees, story maps, whiteboards (step W5)
  tables: 'N', // interactive tables (step W6)
  compilations: 'A', // ordered events and entries, assembled into one Markdown export (Phase 7)
  beats: 'B', // planned story beats (step S5)
  arcs: 'V', // era, arc and story scales, one tree (step AR)
  themes: 'Z', // a question with an inverse (step AR)
} as const

export type EntitySlug = keyof typeof ENTITY_PREFIXES

// Links between entries get codes too (X1, X2...), and so do continuity questions (Q1, Q2...).
// They are records you can point at, but they are not things you link to.
export const RELATIONSHIP_PREFIX = 'X'
export const FLAG_PREFIX = 'Q'
export const TAG_PREFIX = 'T'

// The built-in review tag. Anything tagged UNK was filled in by Claude (or by an import) on a best
// guess and needs Bobby to double check it. He removes the tag once he has confirmed the record.
export const UNK_TAG = 'UNK'

export const ENTITY_SLUGS = Object.keys(ENTITY_PREFIXES) as EntitySlug[]

// The world-building collections. An event "involves" these, and a continuity check compares against them.
export const WORLD_SLUGS = ['characters', 'locations', 'factions', 'cultures', 'races', 'languages', 'lore'] as const

export const PREFIX_TO_SLUG: Record<string, string> = {
  ...Object.fromEntries(Object.entries(ENTITY_PREFIXES).map(([slug, p]) => [p, slug])),
  [RELATIONSHIP_PREFIX]: 'relationships',
  [FLAG_PREFIX]: 'continuity-flags',
  [TAG_PREFIX]: 'tags',
}

// Every letter a code can start with. The single place to touch when a prefix is added -
// CODE_REGEX and the single-code matcher in lib/world/queries.ts both build off this.
export const CODE_PREFIX_CHARS = 'CLEIFRGKSWXQTUABYDNVZ'

// Finds codes like C10, L4, E27 inside any block of text. Whole tokens only, so "C10" matches
// but "ABC10", "C10x" and "C3PO" do not.
export const CODE_REGEX = new RegExp(`(?<![A-Za-z0-9])([${CODE_PREFIX_CHARS}])(\\d{1,6})(?![A-Za-z0-9])`, 'g')

export function extractCodes(text: string): string[] {
  const found = new Set<string>()
  for (const m of text.matchAll(CODE_REGEX)) found.add(`${m[1]}${m[2]}`)
  return [...found]
}

// Compares two codes (e.g. "C2", "C10") in numeric order within each prefix, so C2 sorts before
// C10. A plain string comparison puts C10 and C11 before C2 because "1" < "2" lexicographically.
export function compareCodes(a: string | null | undefined, b: string | null | undefined): number {
  if (!a && !b) return 0
  if (!a) return -1
  if (!b) return 1
  const pa = a.match(/^([A-Za-z]+)(\d+)$/)
  const pb = b.match(/^([A-Za-z]+)(\d+)$/)
  if (!pa || !pb) return a < b ? -1 : a > b ? 1 : 0
  if (pa[1] !== pb[1]) return pa[1] < pb[1] ? -1 : 1
  return Number(pa[2]) - Number(pb[2])
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
