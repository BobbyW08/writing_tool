import { SHEET_ROW_PREFIX } from '@/lib/sheets/templates'

type DetailRow = { label: string; value?: string | null; id?: string | null }

// Two reserved sheet keys (EN2) hold page state rather than an answer: which questions are hidden,
// and which custom questions (added inline) exist. They live in the same `sheet:` rows as answers
// -- so updateDetailsAction's existing "keep every sheet: row" logic preserves them for free -- but
// are excluded from sheetAnswers/sheetLabels so they never render as a question.
export const SHEET_HIDDEN_KEY = '__hidden__'
export const SHEET_CUSTOM_KEY = '__custom__'
const RESERVED_SHEET_KEYS = new Set([SHEET_HIDDEN_KEY, SHEET_CUSTOM_KEY])

// Pulls the sheet answers out of an entry's details rows as { key: answer }.
export function sheetAnswers(details: DetailRow[] | null | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const row of details ?? []) {
    if (typeof row.id === 'string' && row.id.startsWith(SHEET_ROW_PREFIX) && row.value) {
      const key = row.id.slice(SHEET_ROW_PREFIX.length)
      if (!RESERVED_SHEET_KEYS.has(key)) out[key] = row.value
    }
  }
  return out
}

// The original question label saved alongside each answer, by key -- used to display an answer
// under a key the current template no longer defines (the "Other answers" fold).
export function sheetLabels(details: DetailRow[] | null | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const row of details ?? []) {
    if (typeof row.id === 'string' && row.id.startsWith(SHEET_ROW_PREFIX)) {
      const key = row.id.slice(SHEET_ROW_PREFIX.length)
      if (!RESERVED_SHEET_KEYS.has(key)) out[key] = row.label
    }
  }
  return out
}

function reservedSheetValue(details: DetailRow[] | null | undefined, key: string): string | null {
  const rowId = `${SHEET_ROW_PREFIX}${key}`
  return (details ?? []).find((r) => r.id === rowId)?.value ?? null
}

export function hiddenSheetKeys(details: DetailRow[] | null | undefined): string[] {
  const raw = reservedSheetValue(details, SHEET_HIDDEN_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((k) => typeof k === 'string') : []
  } catch {
    return []
  }
}

export type CustomSheetField = { key: string; label: string; sectionId: string; groupTitle?: string }

export function customSheetFields(details: DetailRow[] | null | undefined): CustomSheetField[] {
  const raw = reservedSheetValue(details, SHEET_CUSTOM_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// The rows the free-form details editor should show: everything except sheet answers.
export function nonSheetRows<T extends DetailRow>(details: T[] | null | undefined): T[] {
  return (details ?? []).filter((r) => !(typeof r.id === 'string' && r.id.startsWith(SHEET_ROW_PREFIX)))
}

// Per-entry hidden sheet questions (Phase 13 stage 1a): one reserved row, same `sheet:` prefix so
// it rides along with the other sheet answers (preserved by updateDetailsAction, excluded from
// nonSheetRows) without a schema change. Its value is a JSON array of hidden field keys.
export const HIDDEN_KEYS_ROW_ID = `${SHEET_ROW_PREFIX}__hidden`

export function hiddenSheetKeys(details: DetailRow[] | null | undefined): string[] {
  const row = (details ?? []).find((r) => r.id === HIDDEN_KEYS_ROW_ID)
  if (!row?.value) return []
  try {
    const parsed = JSON.parse(row.value)
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : []
  } catch {
    return []
  }
}
