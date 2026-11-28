'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export type LinkedOption = { id: number; code: string; name: string }
export type CurrentLink = { id: number; code: string; name: string; tag: string }

// Step AR. One small widget for every "pick a related record plus a tag" spot the plan calls for:
// an arc's linked themes with stance (AR3), an event's arcs with role and themes with polarity
// (AR4). Each caller supplies its own option list, tag choices and add/remove server actions.
export function LinkedPicker({
  title, current, options, tagOptions, tagLabel, hrefBase, onAdd, onRemove,
}: {
  title: string
  current: CurrentLink[]
  options: LinkedOption[]
  tagOptions: { label: string; value: string }[]
  tagLabel: string
  /** Prefix a current link's code is appended to, e.g. "/arcs/" or "/themes#". A plain string, not
   * a function -- a function prop here can't cross the server/client boundary when the caller is a
   * server component (only a Server Action reference, via .bind(), survives that crossing). */
  hrefBase: string
  onAdd: (optionId: number, tag: string) => Promise<{ ok: boolean; error?: string }>
  onRemove: (optionId: number) => Promise<{ ok: boolean; error?: string }>
}) {
  const [picked, setPicked] = useState('')
  const [tag, setTag] = useState(tagOptions[0]?.value ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const available = options.filter(o => !current.some(c => c.id === o.id))

  async function handleAdd() {
    if (!picked) return
    setSaving(true)
    setError('')
    const result = await onAdd(Number(picked), tag)
    setSaving(false)
    if (result.ok) {
      setPicked('')
      router.refresh()
    } else {
      setError(result.error ?? 'Could not link')
    }
  }

  async function handleRemove(id: number) {
    setError('')
    const result = await onRemove(id)
    if (result.ok) router.refresh()
    else setError(result.error ?? 'Could not remove')
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      {current.length === 0 && <p className="text-sm text-muted-foreground italic">None yet.</p>}
      {current.map(c => (
        <div key={c.id} className="flex items-center gap-2 text-sm">
          <Link href={`${hrefBase}${c.code}`} className="font-medium underline decoration-muted-foreground/50 underline-offset-2 hover:decoration-foreground">
            {c.name}
          </Link>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">{c.tag}</span>
          <button type="button" onClick={() => handleRemove(c.id)} className="text-xs text-muted-foreground hover:text-destructive">
            Remove
          </button>
        </div>
      ))}
      {available.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select value={picked} onChange={(e) => setPicked(e.target.value)} className="rounded border bg-background px-2 py-1 text-sm">
            <option value="">-- choose --</option>
            {available.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="rounded border bg-background px-2 py-1 text-sm" aria-label={tagLabel}>
            {tagOptions.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <button type="button" onClick={handleAdd} disabled={!picked || saving} className="rounded border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50">
            Add
          </button>
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
