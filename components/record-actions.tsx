'use client'

import { EditableField } from './editable-field'
import { DeleteRecordButton } from './delete-record-button'
import { MoveEntryButton } from './move-entry-button'
import { ArchetypeButton } from './archetype-button'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import { WORLD_SLUGS } from '@/lib/codes'

interface RecordActionsProps {
  collection: string
  id: number
  code: string
  name: string
  canon: boolean | null | undefined
  onDeleted?: () => void
  archetype?: {
    fieldName: string
    value: string | null
    options: { label: string; value: string }[]
  } | null
}

// Entries and events are the only collections "Export as Markdown" covers (Phase 7) -- stories,
// writing, and the structural collections (boards, tables, maps...) don't export this way.
const EXPORTABLE_COLLECTIONS: string[] = [...WORLD_SLUGS, 'events']

// Collections an entry can change type between (lib/world/move.ts).
const MOVABLE_COLLECTIONS: string[] = [...WORLD_SLUGS, 'events', 'stories']

// One shared header-row control: step U1 in traveler-wiki-build-plan.md, placement refined in step
// UX6 (board 9: "rarely used actions go under More"). Every coded collection carries a `canon`
// column via sharedCols() (hard rule 4, rewritten 2026-12-23: canon is binary, nothing in between),
// so the canon checkbox is always shown; only the delete button's cleanup behavior varies per
// collection, and that already lives inside DeleteRecordButton -- tucked under More since it is the
// one destructive, rarely-used action here.
export function RecordActions({ collection, id, code, name, canon, onDeleted, archetype }: RecordActionsProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {EXPORTABLE_COLLECTIONS.includes(collection) && (
        <a
          href={`/api/export/${collection}/${code}`}
          download
          className="rounded border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          Export as Markdown
        </a>
      )}
      {archetype && (
        <ArchetypeButton
          collection={collection}
          docId={id}
          fieldName={archetype.fieldName}
          value={archetype.value}
          options={archetype.options}
        />
      )}
      <div className="flex items-center gap-1 rounded border px-2 py-1 text-xs text-muted-foreground">
        <span>Canon</span>
        <EditableField collection={collection} docId={id} fieldName="canon" value={Boolean(canon)} kind="checkbox" />
      </div>
      {MOVABLE_COLLECTIONS.includes(collection) && <MoveEntryButton collection={collection} id={id} name={name} />}
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="rounded border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            More
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-2">
          <DeleteRecordButton collection={collection} id={id} code={code} name={name} onDeleted={onDeleted} />
        </PopoverContent>
      </Popover>
    </div>
  )
}
