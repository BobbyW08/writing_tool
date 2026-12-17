'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  BookOpen,
  Brain,
  Circle,
  Cpu,
  Eye,
  EyeOff,
  HeartPulse,
  ListChecks,
  Mountain,
  Palette,
  Plus,
  Shirt,
  Swords,
  Target,
  User,
  Users,
} from 'lucide-react'
import { saveSheetAnswerAction, setSheetKeyHiddenAction } from '@/lib/world/actions'
import { CODE_REGEX } from '@/lib/codes'
import { SHEET_CUSTOM_KEY, type CustomSheetField } from '@/lib/sheets/answers'
import type { SheetSection, SheetField } from '@/lib/sheets/templates'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { requestDetailsAddRow } from '@/components/details-editor'

const DEFAULT_CUSTOM_GROUP_TITLE = 'Additional questions'

type CodeMap = Record<string, { name: string; collection: string } | null>
type Status = 'saving' | 'saved' | 'error'

function codesIn(value: string): string[] {
  const re = new RegExp(CODE_REGEX.source, 'g')
  return [...new Set([...value.matchAll(re)].map((m) => m[0]))]
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60)
}

// One generic icon per section, by id -- a visual anchor, not a meaningful taxonomy.
const SECTION_ICONS: Record<string, typeof Circle> = {
  basics: User,
  appearance: Users,
  clothing: Shirt,
  personality: Brain,
  backstory: BookOpen,
  health: HeartPulse,
  skills: Swords,
  relationships: Users,
  goals: Target,
  geography: Mountain,
  population: Users,
  culture: Palette,
  technology: Cpu,
}

function sectionIcon(id: string): typeof Circle {
  return SECTION_ICONS[id] ?? ListChecks
}

function truncate(text: string, max: number): string {
  const trimmed = text.trim().replace(/\s+/g, ' ')
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed
}

// Prompts grouped into sections. Collapsed, a section shows a bullet-point preview of what's
// already answered instead of a wall of empty inputs; opening it ("See full sheet") shows every
// question with its hint, a hide (x) to drop one question from just this entry (Phase 13 stage
// 1a, via setSheetKeyHiddenAction), and inline "+ Add a question" (EN2, via a custom sheet field
// merged into the section). Each answer saves when you leave the box, and any ID code typed in an
// answer (C4, I12) shows underneath as a link to that entry. Switching archetypes never loses an
// answer: anything under a key the current archetype no longer asks falls into "Other answers".
export function SheetEditor({
  collection,
  docId,
  sections,
  answers,
  labels = {},
  hiddenKeys = [],
  customFields: initialCustom = [],
  codeMap,
  openFirst = false,
  credit,
}: {
  collection: string
  docId: number
  sections: SheetSection[]
  answers: Record<string, string>
  labels?: Record<string, string>
  hiddenKeys?: string[]
  customFields?: CustomSheetField[]
  codeMap: CodeMap
  openFirst?: boolean
  credit?: string
}) {
  const router = useRouter()
  const [values, setValues] = useState<Record<string, string>>(answers)
  const [status, setStatus] = useState<Record<string, Status>>({})
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    openFirst && sections[0] ? { [sections[0].id]: true } : {}
  )
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(hiddenKeys))
  const [hidePending, setHidePending] = useState<string | null>(null)
  const [customFields, setCustomFields] = useState<CustomSheetField[]>(initialCustom)
  const [addPopoverOpen, setAddPopoverOpen] = useState<string | null>(null)
  const [addMode, setAddMode] = useState<'blank' | 'group' | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [newGroupTitle, setNewGroupTitle] = useState('')
  const lastSaved = useRef<Record<string, string>>({ ...answers })
  // Saves run one after another, because each one rewrites the entry's details column.
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  function save(key: string, label: string) {
    const value = values[key] ?? ''
    if (value.trim() === (lastSaved.current[key] ?? '').trim()) return
    setStatus((s) => ({ ...s, [key]: 'saving' }))
    queue.current = queue.current.then(async () => {
      const result = await saveSheetAnswerAction(collection, docId, key, label, value)
      if (result.ok) {
        lastSaved.current[key] = value
        setStatus((s) => ({ ...s, [key]: 'saved' }))
        // Re-read the page so newly typed codes resolve to names and links.
        if (codesIn(value).length > 0) router.refresh()
      } else {
        setStatus((s) => ({ ...s, [key]: 'error' }))
      }
    })
  }

  async function toggleHidden(key: string, nextHidden: boolean) {
    setHidePending(key)
    const result = await setSheetKeyHiddenAction(collection, docId, key, nextHidden)
    if (result.ok) {
      setHidden((prev) => {
        const next = new Set(prev)
        if (nextHidden) next.add(key)
        else next.delete(key)
        return next
      })
    }
    setHidePending(null)
  }

  function persistCustom(next: CustomSheetField[]) {
    setCustomFields(next)
    queue.current = queue.current.then(() =>
      saveSheetAnswerAction(collection, docId, SHEET_CUSTOM_KEY, 'Custom sheet questions', JSON.stringify(next))
    )
  }

  function addQuestion(sectionId: string, label: string, groupTitle: string) {
    const trimmed = label.trim()
    if (!trimmed) return
    const key = `custom.${sectionId}.${slug(trimmed)}.${Date.now().toString(36)}`
    persistCustom([...customFields, { key, label: trimmed, sectionId, groupTitle }])
  }

  function closeAddPopover() {
    setAddPopoverOpen(null)
    setAddMode(null)
    setNewLabel('')
    setNewGroupTitle('')
  }

  function submitBlankQuestion(sectionId: string) {
    addQuestion(sectionId, newLabel, DEFAULT_CUSTOM_GROUP_TITLE)
    closeAddPopover()
  }

  function submitNewGroup(sectionId: string) {
    const groupTitle = newGroupTitle.trim()
    if (!groupTitle) return
    addQuestion(sectionId, newLabel || groupTitle, groupTitle)
    closeAddPopover()
  }

  // Merge custom questions into their section, grouped by each field's own groupTitle -- "New
  // group" (item 4's +Add popover) creates a distinct named group rather than everything piling
  // into one "Additional questions" bucket.
  const mergedSections = useMemo(() => {
    return sections.map((section) => {
      const extra = customFields.filter((c) => c.sectionId === section.id)
      if (extra.length === 0) return section
      const groupTitles = [...new Set(extra.map((c) => c.groupTitle ?? DEFAULT_CUSTOM_GROUP_TITLE))]
      const extraGroups = groupTitles.map((title) => ({
        title,
        fields: extra
          .filter((c) => (c.groupTitle ?? DEFAULT_CUSTOM_GROUP_TITLE) === title)
          .map((c): SheetField => ({ key: c.key, label: c.label })),
      }))
      return { ...section, groups: [...section.groups, ...extraGroups] }
    })
  }, [sections, customFields])

  const templateKeys = useMemo(
    () => new Set(mergedSections.flatMap((s) => s.groups.flatMap((g) => g.fields.map((f) => f.key)))),
    [mergedSections]
  )
  const otherAnswers = Object.entries(values)
    .filter(([k, v]) => !templateKeys.has(k) && v.trim())
    .map(([k, v]) => ({ key: k, label: labels[k] ?? k, value: v }))

  return (
    <div className="space-y-2">
      {mergedSections.map((section) => {
        const all = section.groups.flatMap((g) => g.fields)
        const visible = all.filter((f) => !hidden.has(f.key))
        const hiddenFields = all.filter((f) => hidden.has(f.key))
        const answeredFields = visible.filter((f) => (values[f.key] ?? '').trim())
        const isOpen = Boolean(open[section.id])
        const Icon = sectionIcon(section.id)

        return (
          <div key={section.id} className="rounded-md border">
            <button
              type="button"
              onClick={() => setOpen((o) => ({ ...o, [section.id]: !o[section.id] }))}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm font-medium"
            >
              <span className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                {section.title}
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {isOpen ? 'Hide full sheet' : 'See full sheet'} &middot; {answeredFields.length} of {visible.length}
              </span>
            </button>

            {!isOpen && (
              <div className="border-t px-3 py-2">
                {answeredFields.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">No answers yet.</p>
                ) : (
                  <ul className="space-y-0.5 text-xs text-muted-foreground">
                    {answeredFields.slice(0, 4).map((f) => (
                      <li key={f.key}>
                        <span className="font-medium text-foreground">{f.label}:</span>{' '}
                        {truncate(values[f.key] ?? '', 90)}
                      </li>
                    ))}
                    {answeredFields.length > 4 && <li>+{answeredFields.length - 4} more&hellip;</li>}
                  </ul>
                )}
              </div>
            )}

            {isOpen && (
              <div className="space-y-5 border-t px-3 py-3">
                {section.intro && <p className="text-xs text-muted-foreground">{section.intro}</p>}
                {section.groups.map((group, gi) => {
                  const groupFields = group.fields.filter((f) => !hidden.has(f.key))
                  if (groupFields.length === 0) return null
                  return (
                    <div key={gi} className="space-y-3">
                      {group.title && (
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.title}</h3>
                      )}
                      {groupFields.map((f) => {
                        const value = values[f.key] ?? ''
                        const linked = codesIn(value).filter((c) => codeMap[c])
                        return (
                          <div key={f.key} className="group space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <label htmlFor={f.key} className="block text-sm font-medium">{f.label}</label>
                              <button
                                type="button"
                                onClick={() => toggleHidden(f.key, true)}
                                disabled={hidePending === f.key}
                                aria-label={`Hide "${f.label}" on this entry`}
                                title={`Hide "${f.label}" on this entry`}
                                className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus:opacity-100"
                              >
                                <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8">
                                  <line x1="2" y1="2" x2="12" y2="12" /><line x1="12" y1="2" x2="2" y2="12" />
                                </svg>
                              </button>
                            </div>
                            {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
                            <textarea
                              id={f.key}
                              value={value}
                              rows={f.rows ?? 2}
                              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                              onBlur={() => save(f.key, f.label)}
                              className="w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm [field-sizing:content]"
                            />
                            {(linked.length > 0 || status[f.key] === 'saving' || status[f.key] === 'error') && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                {linked.map((c) => (
                                  <Link
                                    key={c}
                                    href={`/${codeMap[c]!.collection}/${c}`}
                                    className="text-muted-foreground underline underline-offset-2 hover:text-foreground"
                                  >
                                    {codeMap[c]!.name}
                                  </Link>
                                ))}
                                {status[f.key] === 'saving' && <span className="text-muted-foreground">Saving...</span>}
                                {status[f.key] === 'error' && <span className="text-destructive">Could not save</span>}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {hiddenFields.length > 0 && (
                    <details className="rounded border border-dashed">
                      <summary className="flex cursor-pointer items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground">
                        <EyeOff className="size-3.5" />
                        {hiddenFields.length} hidden question{hiddenFields.length === 1 ? '' : 's'} on this entry
                      </summary>
                      <ul className="space-y-1 border-t px-2 py-1.5">
                        {hiddenFields.map((f) => (
                          <li key={f.key} className="flex items-center justify-between gap-2 text-xs">
                            <span>{f.label}</span>
                            <button
                              type="button"
                              onClick={() => toggleHidden(f.key, false)}
                              disabled={hidePending === f.key}
                              className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
                            >
                              <Eye className="size-3.5" /> Unhide
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <Popover
                    open={addPopoverOpen === section.id}
                    onOpenChange={(next) => (next ? setAddPopoverOpen(section.id) : closeAddPopover())}
                  >
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="flex items-center gap-1 rounded border border-dashed px-2 py-1 text-xs text-muted-foreground hover:border-solid hover:text-foreground"
                      >
                        <Plus className="size-3.5" /> Add &#9662;
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 space-y-3 p-3">
                      {addMode === null && (
                        <div className="space-y-2">
                          {hiddenFields.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-muted-foreground">Suggested, from this template</p>
                              {hiddenFields.map((f) => (
                                <button
                                  key={f.key}
                                  type="button"
                                  onClick={() => { toggleHidden(f.key, false); closeAddPopover() }}
                                  disabled={hidePending === f.key}
                                  className="block w-full rounded px-1.5 py-1 text-left text-xs hover:bg-accent"
                                >
                                  {f.label}
                                </button>
                              ))}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setAddMode('blank')}
                            className="block w-full rounded px-1.5 py-1 text-left text-xs hover:bg-accent"
                          >
                            New blank question
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddMode('group')}
                            className="block w-full rounded px-1.5 py-1 text-left text-xs hover:bg-accent"
                          >
                            New group
                          </button>
                          <button
                            type="button"
                            onClick={() => { requestDetailsAddRow(); closeAddPopover() }}
                            className="block w-full rounded px-1.5 py-1 text-left text-xs hover:bg-accent"
                          >
                            Free attribute &hellip;
                          </button>
                        </div>
                      )}

                      {addMode === 'blank' && (
                        <div className="space-y-2">
                          <input
                            autoFocus
                            value={newLabel}
                            onChange={(e) => setNewLabel(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') { e.preventDefault(); submitBlankQuestion(section.id) }
                              if (e.key === 'Escape') closeAddPopover()
                            }}
                            placeholder="New question"
                            className="w-full rounded border bg-background px-2 py-1 text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={closeAddPopover} className="rounded border px-2 py-1 text-xs hover:bg-accent">Cancel</button>
                            <button type="button" onClick={() => submitBlankQuestion(section.id)} className="rounded border px-2 py-1 text-xs hover:bg-accent">Add</button>
                          </div>
                        </div>
                      )}

                      {addMode === 'group' && (
                        <div className="space-y-2">
                          <input
                            autoFocus
                            value={newGroupTitle}
                            onChange={(e) => setNewGroupTitle(e.target.value)}
                            placeholder="Group name"
                            className="w-full rounded border bg-background px-2 py-1 text-xs"
                          />
                          <input
                            value={newLabel}
                            onChange={(e) => setNewLabel(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') { e.preventDefault(); submitNewGroup(section.id) }
                              if (e.key === 'Escape') closeAddPopover()
                            }}
                            placeholder="First question in the group"
                            className="w-full rounded border bg-background px-2 py-1 text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={closeAddPopover} className="rounded border px-2 py-1 text-xs hover:bg-accent">Cancel</button>
                            <button type="button" onClick={() => submitNewGroup(section.id)} className="rounded border px-2 py-1 text-xs hover:bg-accent">Add</button>
                          </div>
                        </div>
                      )}
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            )}
          </div>
        )
      })}

      {otherAnswers.length > 0 && (
        <details className="rounded-md border">
          <summary className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm font-medium">
            <span>Other answers</span>
            <span className="text-xs font-normal text-muted-foreground">{otherAnswers.length}</span>
          </summary>
          <div className="space-y-3 border-t px-3 py-3">
            <p className="text-xs text-muted-foreground">
              Answers under a question the current archetype doesn&apos;t ask. Nothing here is lost --
              switch archetypes again and a matching question picks it back up.
            </p>
            {otherAnswers.map(({ key, label, value }) => (
              <div key={key} className="space-y-1">
                <label htmlFor={key} className="text-sm font-medium">{label}</label>
                <textarea
                  id={key}
                  value={values[key] ?? value}
                  rows={2}
                  onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                  onBlur={() => save(key, label)}
                  className="w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm [field-sizing:content]"
                />
              </div>
            ))}
          </div>
        </details>
      )}

      {credit && <p className="text-xs text-muted-foreground">{credit}</p>}
    </div>
  )
}
