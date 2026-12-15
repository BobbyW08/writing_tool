'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createItemIdeaAction, updateItemIdeaAction, deleteItemIdeaAction, promoteItemIdeaAction } from '@/lib/ideas/actions'
import type { ItemIdea } from '@/lib/ideas/queries'

type TagOption = { id: number; name: string }

const ANY = '__any__'

function TagPicker({ label, value, options, onChange }: { label: string; value: number | null; options: TagOption[]; onChange: (id: number | null) => void }) {
  return (
    <Select value={value == null ? ANY : String(value)} onValueChange={(v) => onChange(v === ANY ? null : Number(v))}>
      <SelectTrigger className="h-7 w-full text-xs"><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{label}: any</SelectItem>
        {options.map((o) => <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function IdeaCard({ idea, tagOptions, onChanged }: {
  idea: ItemIdea
  tagOptions: { characters: TagOption[]; locations: TagOption[]; stories: TagOption[] }
  onChanged: () => void
}) {
  const [name, setName] = useState(idea.name)
  const [note, setNote] = useState(idea.note ?? '')
  const [pending, startTransition] = useTransition()
  const [promotedCode, setPromotedCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = (field: 'name' | 'note' | 'characterId' | 'locationId' | 'storyId', value: string | number | null) => {
    startTransition(async () => {
      await updateItemIdeaAction(idea.id, field, value)
      onChanged()
    })
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border bg-amber-50 p-3 shadow-sm dark:bg-amber-950/20">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() && name !== idea.name && save('name', name.trim())}
        className="h-7 border-none bg-transparent px-1 font-semibold shadow-none focus-visible:ring-1"
      />
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note !== (idea.note ?? '') && save('note', note || null)}
        placeholder="Notes..."
        rows={3}
        className="resize-none border-none bg-transparent px-1 text-sm shadow-none focus-visible:ring-1"
      />
      <TagPicker label="Character" value={idea.characterId} options={tagOptions.characters} onChange={(v) => save('characterId', v)} />
      <TagPicker label="Location" value={idea.locationId} options={tagOptions.locations} onChange={(v) => save('locationId', v)} />
      <TagPicker label="Story" value={idea.storyId} options={tagOptions.stories} onChange={(v) => save('storyId', v)} />
      {error && <p className="text-xs text-destructive">{error}</p>}
      {promotedCode ? (
        <Link href={`/lore/${promotedCode}`} className="text-xs text-blue-700 hover:underline dark:text-blue-300">
          Promoted to {promotedCode} &rarr;
        </Link>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => startTransition(async () => {
              const result = await promoteItemIdeaAction(idea.id)
              if (!result.ok) { setError(result.error ?? 'Could not promote.'); return }
              setPromotedCode(result.code ?? null)
              onChanged()
            })}
          >
            Promote to Lore
          </Button>
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(async () => { await deleteItemIdeaAction(idea.id); onChanged() })}
            className="text-xs text-muted-foreground hover:text-destructive"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  )
}

export function IdeasBoard({ ideas, tagOptions }: {
  ideas: ItemIdea[]
  tagOptions: { characters: TagOption[]; locations: TagOption[]; stories: TagOption[] }
}) {
  const router = useRouter()
  const [newName, setNewName] = useState('')
  const [pending, startTransition] = useTransition()
  const [filterCharacter, setFilterCharacter] = useState<number | null>(null)
  const [filterLocation, setFilterLocation] = useState<number | null>(null)
  const [filterStory, setFilterStory] = useState<number | null>(null)

  const visible = ideas.filter((i) =>
    (filterCharacter == null || i.characterId === filterCharacter) &&
    (filterLocation == null || i.locationId === filterLocation) &&
    (filterStory == null || i.storyId === filterStory))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <div className="w-40"><TagPicker label="Character" value={filterCharacter} options={tagOptions.characters} onChange={setFilterCharacter} /></div>
        <div className="w-40"><TagPicker label="Location" value={filterLocation} options={tagOptions.locations} onChange={setFilterLocation} /></div>
        <div className="w-40"><TagPicker label="Story" value={filterStory} options={tagOptions.stories} onChange={setFilterStory} /></div>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!newName.trim()) return
          startTransition(async () => {
            await createItemIdeaAction({ name: newName.trim() })
            setNewName('')
            router.refresh()
          })
        }}
      >
        <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New item idea..." className="max-w-sm" />
        <Button type="submit" disabled={pending || !newName.trim()}>Add</Button>
      </form>
      {visible.length === 0 ? (
        <p className="text-sm italic text-muted-foreground">No item ideas yet. Jot one down above.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((idea) => <IdeaCard key={idea.id} idea={idea} tagOptions={tagOptions} onChanged={() => router.refresh()} />)}
        </div>
      )}
    </div>
  )
}
