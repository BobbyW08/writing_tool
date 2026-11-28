'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { setArcParentAction } from '@/lib/arcs/actions'
import { StatusBadge } from '@/components/status-badge'

export type ArcTreeNode = {
  id: number
  code: string
  name: string
  slug: string
  scale: string
  claim: string | null
  status: string | null
  parentId: number | null
}

const SCALE_LABEL: Record<string, string> = { era: 'Era', arc: 'Arc', story: 'Story' }
const NEXT_SCALE: Record<string, string> = { era: 'arc', arc: 'story', story: 'story' }

function buildTree(nodes: ArcTreeNode[]): Map<number | null, ArcTreeNode[]> {
  const map = new Map<number | null, ArcTreeNode[]>()
  for (const n of nodes) {
    const parent = n.parentId ?? null
    if (!map.has(parent)) map.set(parent, [])
    map.get(parent)!.push(n)
  }
  return map
}

function Row({
  node, depth, tree, collapsed, onToggle, dragOver, onDragStart, onDragOver, onDragLeave, onDrop,
}: {
  node: ArcTreeNode
  depth: number
  tree: Map<number | null, ArcTreeNode[]>
  collapsed: Set<number>
  onToggle: (id: number) => void
  dragOver: number | null
  onDragStart: (id: number) => void
  onDragOver: (e: React.DragEvent, id: number) => void
  onDragLeave: () => void
  onDrop: (e: React.DragEvent, id: number) => void
}) {
  const children = tree.get(node.id) ?? []
  const isCollapsed = collapsed.has(node.id)
  const nextScale = NEXT_SCALE[node.scale] ?? 'story'

  return (
    <div>
      <div
        draggable
        onDragStart={() => onDragStart(node.id)}
        onDragOver={(e) => onDragOver(e, node.id)}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, node.id)}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        className={`group flex items-center gap-2 rounded py-1 pr-2 text-sm hover:bg-accent ${dragOver === node.id ? 'bg-accent/60 ring-1 ring-ring' : ''}`}
      >
        {children.length > 0 ? (
          <button type="button" onClick={() => onToggle(node.id)} className="w-4 shrink-0 text-muted-foreground">
            {isCollapsed ? '▸' : '▾'}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
          {SCALE_LABEL[node.scale] ?? node.scale}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground shrink-0">{node.code}</span>
        <Link href={`/arcs/${node.code}`} className="flex-1 truncate font-medium hover:underline">
          {node.name}
        </Link>
        {node.claim && <span className="hidden max-w-xs truncate text-xs italic text-muted-foreground sm:inline">{node.claim}</span>}
        {node.status && <StatusBadge status={node.status} className="shrink-0" />}
        <Link
          href={`/arcs/new?parentId=${node.id}&scale=${nextScale}`}
          className="shrink-0 text-xs text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100"
        >
          + Add
        </Link>
      </div>
      {!isCollapsed && children.map(child => (
        <Row
          key={child.id} node={child} depth={depth + 1} tree={tree} collapsed={collapsed} onToggle={onToggle}
          dragOver={dragOver} onDragStart={onDragStart} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}
        />
      ))}
    </div>
  )
}

export function ArcsTree({ arcs }: { arcs: ArcTreeNode[] }) {
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set())
  const [dragOver, setDragOver] = useState<number | null>(null)
  const [error, setError] = useState('')
  const dragIdRef = useRef<number | null>(null)
  const router = useRouter()

  const tree = buildTree(arcs)
  const roots = tree.get(null) ?? []

  function toggle(id: number) {
    setCollapsed(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  async function handleDrop(e: React.DragEvent, targetId: number) {
    e.preventDefault()
    setDragOver(null)
    const dragId = dragIdRef.current
    dragIdRef.current = null
    if (!dragId || dragId === targetId) return
    setError('')
    const result = await setArcParentAction(dragId, targetId)
    if (result.ok) router.refresh()
    else setError(result.error ?? 'Could not reparent')
  }

  async function handleDropAtRoot(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(null)
    const dragId = dragIdRef.current
    dragIdRef.current = null
    if (!dragId) return
    setError('')
    const result = await setArcParentAction(dragId, null)
    if (result.ok) router.refresh()
    else setError(result.error ?? 'Could not reparent')
  }

  if (arcs.length === 0) {
    return <p className="text-sm text-muted-foreground">No eras, arcs or stories yet.</p>
  }

  return (
    <div className="space-y-1">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropAtRoot}
        className="rounded-md border border-dashed p-1"
      >
        {roots.map(node => (
          <Row
            key={node.id} node={node} depth={0} tree={tree} collapsed={collapsed} onToggle={toggle}
            dragOver={dragOver}
            onDragStart={(id) => { dragIdRef.current = id }}
            onDragOver={(e, id) => { e.preventDefault(); setDragOver(id) }}
            onDragLeave={() => setDragOver(null)}
            onDrop={handleDrop}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Drag a row onto another to nest it there, or onto the dashed area to lift it to the top level.</p>
    </div>
  )
}
