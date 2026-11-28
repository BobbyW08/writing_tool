import Link from 'next/link'
import { getAllArcs } from '@/lib/arcs/queries'
import { ArcsTree } from '@/components/arcs-tree'

// Step AR2: eras, arcs and stories nested in one nested/collapsible tree, scoped to the `arcs`
// table (scale: era/arc/story) -- distinct from the sidebar's world-tree.tsx, which is sidebar-
// specific (mode switching, editor-drag payloads) and not a fit to reuse directly.

export default async function ArcsPage() {
  const arcs = await getAllArcs()

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Arcs</h1>
          <p className="text-sm text-muted-foreground">Eras, arcs and stories -- where Sero stands, and what it costs him.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/arcs/coverage" className="rounded border px-3 py-1.5 text-sm hover:bg-accent">
            Coverage
          </Link>
          <Link href="/arcs/new?scale=era" className="rounded border px-3 py-1.5 text-sm hover:bg-accent">
            + New era
          </Link>
        </div>
      </div>
      <ArcsTree arcs={arcs} />
    </div>
  )
}
