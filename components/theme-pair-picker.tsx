'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { pairThemesAction } from '@/lib/arcs/actions'

export function ThemePairPicker({
  themeId, currentInverseId, options,
}: {
  themeId: number
  currentInverseId: number | null
  options: { id: number; code: string; name: string }[]
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  async function handleChange(value: string) {
    setSaving(true)
    setError('')
    const result = await pairThemesAction(themeId, value ? Number(value) : null)
    setSaving(false)
    if (result.ok) router.refresh()
    else setError(result.error ?? 'Could not pair')
  }

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>Inverse:</span>
      <select
        value={currentInverseId ?? ''}
        onChange={(e) => handleChange(e.target.value)}
        disabled={saving}
        className="rounded border bg-background px-2 py-1 text-sm text-foreground"
      >
        <option value="">-- none --</option>
        {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {error && <span className="text-destructive">{error}</span>}
    </div>
  )
}
