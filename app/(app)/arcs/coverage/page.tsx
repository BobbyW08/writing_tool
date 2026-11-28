import Link from "next/link";
import { getCoverage } from "@/lib/arcs/queries";

// Step AR7: flags only, never validation errors (hard rule 21 extended to arc/theme/scope links).
function FlagList({ title, items, href }: { title: string; items: { id: number; code: string; name: string }[]; href: (code: string) => string }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-semibold">{title} <span className="text-muted-foreground">({items.length})</span></p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">None.</p>
      ) : (
        <ul className="ml-2 space-y-0.5">
          {items.map(i => (
            <li key={i.id} className="text-sm">
              <Link href={href(i.code)} className="hover:underline">{i.name}</Link>
              <span className="ml-2 font-mono text-xs text-muted-foreground">{i.code}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function CoveragePage() {
  const coverage = await getCoverage();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/arcs" className="text-sm text-muted-foreground hover:underline">Arcs</Link>
        <h1 className="mt-1 text-2xl font-semibold">Coverage</h1>
        <p className="text-sm text-muted-foreground">Flags only, nothing here blocks a save. Fill these in when it helps, not because the list says to.</p>
      </div>

      <FlagList title="Events with no arc and no theme" items={coverage.orphanEvents} href={(c) => `/events/${c}`} />
      <FlagList title="Stories with no arc-linked event" items={coverage.orphanStories} href={(c) => `/stories/${c}`} />
      <FlagList title="Eras missing a large event" items={coverage.erasMissingLarge} href={() => `/timeline`} />
      <FlagList title="Eras missing a small event" items={coverage.erasMissingSmall} href={() => `/timeline`} />
      <FlagList title="Arcs with no claim" items={coverage.arcsWithNoClaim} href={(c) => `/arcs/${c}`} />
      <FlagList title="Themes with no inverse, events or arcs" items={coverage.themesWithNoInverseOrEvents} href={(c) => `/themes#${c}`} />
    </div>
  );
}
