'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { EditableField } from './editable-field'
import { DeleteRecordButton } from './delete-record-button'
import { bulkSetFieldAction, bulkDeleteAction } from '@/lib/world/actions'
import { compareCodes } from '@/lib/codes'
import type { ListViewConfig } from '@/lib/world/listViews'

export interface TableRow {
  id: number
  code?: string | null
  name: string
  canon?: boolean
  [key: string]: unknown
}

interface CollectionTableViewProps {
  collection: string
  rows: TableRow[]
  config: ListViewConfig
}

function cellHref(collection: string, code: string | null | undefined) {
  if (!code) return '#'
  if (collection === 'events') return `/events/${code}`
  if (collection === 'stories') return `/stories/${code}`
  return `/${collection}/${code}`
}

export function CollectionTableView({ collection, rows: initialRows, config }: CollectionTableViewProps) {
  const [rows, setRows] = useState(initialRows)
  const [filter, setFilter] = useState('')
  const [sortKey, setSortKey] = useState<string>('code')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [skippedMsg, setSkippedMsg] = useState('')

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const list = q
      ? rows.filter(r => r.name.toLowerCase().includes(q) || (r.code ?? '').toLowerCase().includes(q))
      : rows
    return [...list].sort((a, b) => {
      let cmp: number
      if (sortKey === 'code') {
        cmp = compareCodes(a.code, b.code)
      } else {
        const av = a[sortKey]
        const bv = b[sortKey]
        const an = av == null ? '' : av
        const bn = bv == null ? '' : bv
        cmp = an < bn ? -1 : an > bn ? 1 : 0
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [rows, filter, sortKey, sortDir])

  function toggleSort(key: string) {
    if (sortKey === key) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir('asc') }
  }

  function toggleSelect(id: number) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    setSelected(prev => (prev.size === filtered.length ? new Set() : new Set(filtered.map(r => r.id))))
  }

  async function handleBulkStatus(value: string) {
    if (!config.statusField) return
    const ids = Array.from(selected)
    await bulkSetFieldAction(collection, ids, config.statusField, value)
    setRows(prev => prev.map(r => (ids.includes(r.id) ? { ...r, [config.statusField as string]: value } : r)))
  }

  async function handleBulkCanon(canon: boolean) {
    const ids = Array.from(selected)
    await bulkSetFieldAction(collection, ids, 'canon', canon)
    setRows(prev => prev.map(r => (ids.includes(r.id) ? { ...r, canon } : r)))
  }

  async function handleBulkDelete() {
    const ids = Array.from(selected)
    const result = await bulkDeleteAction(collection, ids)
    setRows(prev => prev.filter(r => !result.deleted.includes(r.id)))
    setSelected(new Set())
    setConfirmingDelete(false)
    setSkippedMsg(result.skipped.length > 0
      ? `${result.skipped.length} record${result.skipped.length === 1 ? '' : 's'} not deleted -- other records still reference them.`
      : '')
  }

  const columns = ['code', 'name', ...(config.statusField ? [config.statusField] : []), 'canon', ...config.keyFields.map(f => f.name)]

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by name or code"
          className="w-64 rounded border bg-background px-2 py-1 text-sm"
        />
        {selected.size > 0 && (
          <div className="flex flex-1 items-center gap-2 rounded-md border bg-accent/40 px-2 py-1 text-xs">
            <span>{selected.size} selected</span>
            {config.statusField && config.statusOptions && (
              <select
                onChange={(e) => { if (e.target.value) { handleBulkStatus(e.target.value); e.target.value = '' } }}
                className="rounded border bg-background px-1.5 py-1"
                defaultValue=""
              >
                <option value="" disabled>Set {config.statusColumnLabel ?? 'status'}...</option>
                {config.statusOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            )}
            <button type="button" onClick={() => handleBulkCanon(true)} className="rounded border px-2 py-1 hover:bg-accent">Mark canon</button>
            <button type="button" onClick={() => handleBulkCanon(false)} className="rounded border px-2 py-1 hover:bg-accent">Clear canon</button>
            <div className="ml-auto flex items-center gap-1">
              {confirmingDelete ? (
                <>
                  <span className="text-destructive">Delete {selected.size}?</span>
                  <button type="button" onClick={handleBulkDelete} className="rounded bg-destructive px-2 py-1 text-destructive-foreground hover:opacity-80">Yes</button>
                  <button type="button" onClick={() => setConfirmingDelete(false)} className="rounded border px-2 py-1 hover:bg-accent">Cancel</button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmingDelete(true)} className="rounded border border-destructive/40 px-2 py-1 text-destructive hover:bg-destructive/10">Delete selected</button>
              )}
            </div>
          </div>
        )}
      </div>

      {skippedMsg && <p className="text-xs text-muted-foreground">{skippedMsg}</p>}

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-left">
              <th className="w-8 p-2">
                <input type="checkbox" checked={selected.size > 0 && selected.size === filtered.length} onChange={toggleSelectAll} />
              </th>
              {columns.map(col => (
                <th key={col} className="cursor-pointer select-none p-2 text-xs font-semibold text-muted-foreground" onClick={() => toggleSort(col)}>
                  {col === config.statusField ? (config.statusColumnLabel ?? 'Status') : col === 'canon' ? 'Canon' : (config.keyFields.find(f => f.name === col)?.label ?? col[0].toUpperCase() + col.slice(1))}
                  {sortKey === col && (sortDir === 'asc' ? ' ↑' : ' ↓')}
                </th>
              ))}
              <th className="w-10 p-2"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(row => (
              <tr key={row.id} className="border-b last:border-0 hover:bg-accent/30">
                <td className="p-2">
                  <input type="checkbox" checked={selected.has(row.id)} onChange={() => toggleSelect(row.id)} />
                </td>
                <td className="whitespace-nowrap p-2 font-mono text-xs text-muted-foreground">
                  <Link href={cellHref(collection, row.code)} className="hover:underline">{row.code}</Link>
                </td>
                <td className="p-2">
                  <EditableField collection={collection} docId={row.id} fieldName="name" value={row.name} kind="text" />
                </td>
                {config.statusField && config.statusOptions && (
                  <td className="p-2">
                    <EditableField collection={collection} docId={row.id} fieldName={config.statusField} value={row[config.statusField] as string} kind="select" options={config.statusOptions} />
                  </td>
                )}
                <td className="p-2">
                  <EditableField
                    collection={collection}
                    docId={row.id}
                    fieldName="canon"
                    value={row.canon ?? false}
                    kind="checkbox"
                    onSaved={(newValue) => setRows(prev => prev.map(r => r.id === row.id ? { ...r, canon: Boolean(newValue) } : r))}
                  />
                </td>
                {config.keyFields.map(f => (
                  <td key={f.name} className="p-2">
                    <EditableField
                      collection={collection}
                      docId={row.id}
                      fieldName={f.name}
                      value={row[f.name] as string | number | boolean | null}
                      kind={f.kind}
                      options={f.options}
                      onSaved={(newValue) => setRows(prev => prev.map(r => r.id === row.id ? { ...r, [f.name]: newValue } : r))}
                    />
                  </td>
                ))}
                <td className="p-2 text-right">
                  <DeleteRecordButton
                    collection={collection}
                    id={row.id}
                    code={row.code ?? String(row.id)}
                    name={row.name}
                    onDeleted={() => setRows(prev => prev.filter(r => r.id !== row.id))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
