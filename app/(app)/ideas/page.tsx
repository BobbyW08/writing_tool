import { getOpenItemIdeas, getIdeaTagOptions } from '@/lib/ideas/queries'
import { IdeasBoard } from '@/components/ideas-board'

export default async function IdeasPage() {
  const [ideas, tagOptions] = await Promise.all([getOpenItemIdeas(), getIdeaTagOptions()])

  return (
    <div className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Ideas</h1>
        <p className="text-sm text-muted-foreground">
          Item ideas you haven&apos;t written into canon yet. Jot one down, tag who or where it belongs with, and
          promote it to a real Lore entry once it is ready.
        </p>
      </div>
      <IdeasBoard ideas={ideas} tagOptions={tagOptions} />
    </div>
  )
}
