'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateFieldAction } from '@/lib/world/actions'

interface Option { label: string; value: string }

// The header action row's "Change archetype" control (Phase 14, item 4) -- same inline-expand
// pattern as MoveEntryButton, but writes the collection's archetype/kind/category column
// (ARCHETYPE_FIELD_NAME in lib/sheets/templates.ts) instead of changing the record's type.
// Picking a new value swaps which sheet template renders below, same as editing the field inline
// did before; this just gives it its own header button instead of burying it in the field list.
export function ArchetypeButton({
  collection,
  docId,
  fieldName,
  value,
  options,
}: {
  collection: string
  docId: number
  fieldName: string
  value: string | null
  options: Option[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value ?? '')
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="rounded border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
        Change archetype
      </button>
    )
  }

  function confirm() {
    setError('')
    start(async () => {
      const result = await updateFieldAction(collection, docId, fieldName, draft || null)
      if (result.ok) {
        setOpen(false)
        router.refresh()
      } else {
        setError(result.error ?? 'Save failed')
      }
    })
  }

  return (
    <div className="flex items-center gap-2 rounded-md border p-2 text-xs">
      <select
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="h-7 rounded border bg-background px-1.5 text-xs"
        aria-label="Archetype"
      >
        <option value="">-- none --</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <span className="text-destructive">{error}</span>}
      <button type="button" onClick={confirm} disabled={pending} className="rounded bg-primary px-2 py-1 text-primary-foreground hover:opacity-80 disabled:opacity-50">
        {pending ? 'Saving...' : 'Save'}
      </button>
      <button type="button" onClick={() => { setOpen(false); setError('') }} className="rounded border px-2 py-1 hover:bg-accent">
        Cancel
      </button>
    </div>
  )
}
