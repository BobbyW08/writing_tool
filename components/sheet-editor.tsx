'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MessageCircleQuestion, X, Plus, EyeOff, Eye } from 'lucide-react'
import { saveSheetAnswerAction } from '@/lib/world/actions'
import { CODE_REGEX } from '@/lib/codes'
import { SHEET_HIDDEN_KEY, SHEET_CUSTOM_KEY, type CustomSheetField } from '@/lib/sheets/answers'
import type { SheetSection, SheetField } from '@/lib/sheets/templates'

type CodeMap = Record<string, { name: string; collection: string } | null>
type Status = 'saving' | 'saved' | 'error'

function codesIn(value: string): string[] {
  const re = new RegExp(CODE_REGEX.source, 'g')
  return [...new Set([...value.matchAll(re)].map((m) => m[0]))]
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60)
}

// Prompts grouped into collapsible sections. Each answer saves when you leave the box, and any ID
// code typed in an answer (C4, I12) shows underneath as a link to that entry. EN2 adds: a hide (x)
// on every question, inline "+ Add a question", and an "Other answers" fold for answers under a key
// the currently chosen archetype no longer asks (switching archetypes never loses an answer).
export function SheetEditor({
  collection,
  docId,
  sections,
  answers,
  labels = {},
  hiddenKeys: initialHidden = [],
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
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(initialHidden))
  const [customFields, setCustomFields] = useState<CustomSheetField[]>(initialCustom)
  const [shownHiddenFor, setShownHiddenFor] = useState<Set<string>>(new Set())
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const [newLabel, setNewLabel] = useState('')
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

  function persistHidden(next: Set<string>) {
    setHidden(next)
    queue.current = queue.current.then(() =>
      saveSheetAnswerAction(collection, docId, SHEET_HIDDEN_KEY, 'Hidden sheet keys', JSON.stringify([...next]))
    )
  }

  function persistCustom(next: CustomSheetField[]) {
    setCustomFields(next)
    queue.current = queue.current.then(() =>
      saveSheetAnswerAction(collection, docId, SHEET_CUSTOM_KEY, 'Custom sheet questions', JSON.stringify(next))
    )
  }

  function addQuestion(sectionId: string) {
    const label = newLabel.trim()
    if (!label) { setAddingTo(null); return }
    const key = `custom.${sectionId}.${slug(label)}.${Date.now().toString(36)}`
    persistCustom([...customFields, { key, label, sectionId, groupTitle: 'Additional questions' }])
    setAddingTo(null)
    setNewLabel('')
  }

  // Merge custom questions into their section, grouped under "Additional questions".
  const mergedSections = useMemo(() => {
    return sections.map((section) => {
      const extra = customFields.filter((c) => c.sectionId === section.id)
      if (extra.length === 0) return section
      const extraFields: SheetField[] = extra.map((c) => ({ key: c.key, label: c.label }))
      return { ...section, groups: [...section.groups, { title: 'Additional questions', fields: extraFields }] }
    })
  }, [sections, customFields])

  const templateKeys = useMemo(
    () => new Set(mergedSections.flatMap((s) => s.groups.flatMap((g) => g.fields.map((f) => f.key)))),
    [mergedSections]
  )
  const otherAnswers = Object.entries(values)
    .filter(([k, v]) => !templateKeys.has(k) && v.trim())
    .map(([k, v]) => ({ key: k, label: labels[k] ?? k, value: v }))

  function fieldRow(f: SheetField, sectionId: string) {
    const value = values[f.key] ?? ''
    const linked = codesIn(value).filter((c) => codeMap[c])
    const isHidden = hidden.has(f.key)
    if (isHidden && !shownHiddenFor.has(sectionId)) return null
    return (
      <div key={f.key} className={`space-y-1 ${isHidden ? 'opacity-60' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <label htmlFor={f.key} className="flex items-center gap-1.5 text-sm font-medium">
            <MessageCircleQuestion className="size-3.5 shrink-0 text-muted-foreground" />
            {f.label}
          </label>
          <button
            type="button"
            onClick={() => {
              const next = new Set(hidden)
              if (isHidden) next.delete(f.key); else next.add(f.key)
              persistHidden(next)
            }}
            className="shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={isHidden ? 'Unhide question' : 'Hide question'}
            title={isHidden ? 'Unhide this question' : "Hide this question (it won't be asked again)"}
          >
            {isHidden ? <Eye className="size-3.5" /> : <X className="size-3.5" />}
          </button>
        </div>
        {f.hint && <p className="pl-5 text-xs text-muted-foreground">{f.hint}</p>}
        {!isHidden && (
          <textarea
            id={f.key}
            value={value}
            rows={f.rows ?? 2}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            onBlur={() => save(f.key, f.label)}
            className="w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm [field-sizing:content]"
          />
        )}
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
  }

  return (
    <div className="space-y-2">
      {mergedSections.map((section, i) => {
        const all = section.groups.flatMap((g) => g.fields)
        const answered = all.filter((f) => (values[f.key] ?? '').trim()).length
        const hiddenInSection = all.filter((f) => hidden.has(f.key)).length
        const showingHidden = shownHiddenFor.has(section.id)
        return (
          <details key={section.id} open={openFirst && i === 0} className="rounded-md border">
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm font-medium">
              <span>{section.title}</span>
              <span className="text-xs font-normal text-muted-foreground">{answered} of {all.length}</span>
            </summary>
            <div className="space-y-5 border-t px-3 py-3">
              {section.intro && <p className="text-xs text-muted-foreground">{section.intro}</p>}
              {section.groups.map((group, gi) => (
                <div key={gi} className="space-y-3">
                  {group.title && (
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.title}</h3>
                  )}
                  {group.fields.map((f) => fieldRow(f, section.id))}
                </div>
              ))}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {hiddenInSection > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = new Set(shownHiddenFor)
                      if (showingHidden) next.delete(section.id); else next.add(section.id)
                      setShownHiddenFor(next)
                    }}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <EyeOff className="size-3.5" />
                    {showingHidden ? 'Hide hidden questions' : `${hiddenInSection} hidden question${hiddenInSection > 1 ? 's' : ''}`}
                  </button>
                )}

                {addingTo === section.id ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      autoFocus
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); addQuestion(section.id) }
                        if (e.key === 'Escape') { setAddingTo(null); setNewLabel('') }
                      }}
                      placeholder="New question"
                      className="flex-1 rounded border bg-background px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addQuestion(section.id)}
                      className="rounded border px-2 py-1 text-xs hover:bg-accent"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setAddingTo(section.id); setNewLabel('') }}
                    className="flex items-center gap-1 rounded border border-dashed px-2 py-1 text-xs text-muted-foreground hover:border-solid hover:text-foreground"
                  >
                    <Plus className="size-3.5" /> Add a question
                  </button>
                )}
              </div>
            </div>
          </details>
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
