// Predictive inline word completion (Phase 12). Pure functions, no database and no editor, so the
// editor and the tests share the same rules. Shares its tokenizer with lib/studio/name-index.ts.

import { WORD } from '@/lib/studio/name-index'

const MIN_PREFIX = 3
const MIN_OCCURRENCES = 2 // a word seen only once anywhere is too weak a signal to offer
const BIGRAM_WEIGHT = 5
const ENTITY_BOOST = 3

export type PredictIndex = {
  // Lowercased word -> how many times it's been seen.
  unigram: Map<string, number>
  // Lowercased previous word -> lowercased word that followed it -> how many times.
  bigram: Map<string, Map<string, number>>
  // Lowercased word -> its most common original-cased spelling, for display.
  display: Map<string, string>
  // Lowercased words drawn from known entity names and aliases, for a ranking bump.
  entityBoost: Set<string>
  // Bookkeeping behind `display`: lowercased word -> spelling -> how many times that spelling was seen.
  variants: Map<string, Map<string, number>>
}

export function buildPredictIndex(texts: string[], entityNames: string[] = []): PredictIndex {
  const index: PredictIndex = {
    unigram: new Map(),
    bigram: new Map(),
    display: new Map(),
    entityBoost: new Set(),
    variants: new Map(),
  }
  for (const text of texts) {
    let prevLower: string | null = null
    for (const word of text.match(WORD) ?? []) {
      addWord(index, word)
      const lower = word.toLowerCase()
      if (prevLower) addBigram(index, prevLower, lower)
      prevLower = lower
    }
  }
  for (const name of entityNames) {
    for (const word of name.match(WORD) ?? []) {
      index.entityBoost.add(word.toLowerCase())
    }
  }
  return index
}

// Folds one just-committed word into a live index immediately, so what Bobby writes this session
// is predictable within the same session (Phase 12, P4).
export function foldInWord(index: PredictIndex, prevWord: string | null, word: string): void {
  if (!word) return
  addWord(index, word)
  if (prevWord) addBigram(index, prevWord.toLowerCase(), word.toLowerCase())
}

export type Prediction = {
  // The full predicted word, in its stored display casing.
  word: string
  // The remainder to show as ghost text: `word` minus the part already typed.
  completion: string
  // Whether `word` is a known entity name or alias.
  isEntity: boolean
}

export function predictCompletion(index: PredictIndex, prefix: string, prevWord: string | null): Prediction | null {
  if (prefix.length < MIN_PREFIX) return null
  const lowerPrefix = prefix.toLowerCase()
  const prevLower = prevWord ? prevWord.toLowerCase() : null

  let best: string | null = null
  let bestScore = -Infinity
  for (const [lower, count] of index.unigram) {
    if (count < MIN_OCCURRENCES) continue
    if (lower.length <= lowerPrefix.length) continue
    if (!lower.startsWith(lowerPrefix)) continue
    const bigramCount = prevLower ? index.bigram.get(prevLower)?.get(lower) ?? 0 : 0
    const entity = index.entityBoost.has(lower) ? ENTITY_BOOST : 0
    const score = bigramCount * BIGRAM_WEIGHT + count + entity
    if (best === null || score > bestScore || (score === bestScore && isBetterTieBreak(lower, best))) {
      best = lower
      bestScore = score
    }
  }
  if (best === null) return null

  const displayWord = index.display.get(best) ?? best
  return {
    word: displayWord,
    completion: displayWord.slice(prefix.length),
    isEntity: index.entityBoost.has(best),
  }
}

// Whole-word prediction on a word boundary (Phase 12, P6): nothing of the next word has been
// typed yet, so this ranks candidates purely by how often they actually followed `prevWord` in
// the corpus, not by raw frequency -- a word's own overall popularity is irrelevant here.
export function predictNextWord(index: PredictIndex, prevWord: string): Prediction | null {
  const row = index.bigram.get(prevWord.toLowerCase())
  if (!row) return null

  let best: string | null = null
  let bestCount = -Infinity
  for (const [lower, count] of row) {
    if (count < MIN_OCCURRENCES) continue
    if (best === null || count > bestCount || (count === bestCount && isBetterTieBreak(lower, best))) {
      best = lower
      bestCount = count
    }
  }
  if (best === null) return null

  const displayWord = index.display.get(best) ?? best
  return { word: displayWord, completion: displayWord, isEntity: index.entityBoost.has(best) }
}

// Shorter completion wins; a further tie breaks alphabetically.
function isBetterTieBreak(candidate: string, current: string): boolean {
  if (candidate.length !== current.length) return candidate.length < current.length
  return candidate < current
}

function addWord(index: PredictIndex, word: string): void {
  const lower = word.toLowerCase()
  index.unigram.set(lower, (index.unigram.get(lower) ?? 0) + 1)

  let variants = index.variants.get(lower)
  if (!variants) {
    variants = new Map()
    index.variants.set(lower, variants)
  }
  variants.set(word, (variants.get(word) ?? 0) + 1)

  let bestVariant = word
  let bestCount = -1
  for (const [variant, count] of variants) {
    if (count > bestCount) {
      bestCount = count
      bestVariant = variant
    }
  }
  index.display.set(lower, bestVariant)
}

function addBigram(index: PredictIndex, prevLower: string, lower: string): void {
  let row = index.bigram.get(prevLower)
  if (!row) {
    row = new Map()
    index.bigram.set(prevLower, row)
  }
  row.set(lower, (row.get(lower) ?? 0) + 1)
}
