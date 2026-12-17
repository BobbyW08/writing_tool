import Link from "next/link";
import { STORY_ERA_LABELS } from "@/lib/stories";

type StoryRow = {
  id: number;
  code?: string | null;
  name: string;
  era?: string | null;
  startYear?: number | null;
  yearLabel?: string | null;
  floating?: boolean | null;
};

// Phase 14 item 7: "a timeline on the side" -- every story in timeline order (startYear, floating
// ones last), as a compact rail next to the main list. Purely presentational, so it stays a plain
// server component next to the client-side filtered list.
export function StoriesTimelineRail({ stories }: { stories: StoryRow[] }) {
  return (
    <aside className="w-56 shrink-0 space-y-1 rounded-lg border p-3 text-sm">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Timeline</p>
      <ol className="space-y-1">
        {stories.map((s) => (
          <li key={s.id}>
            <Link href={`/stories/${s.code ?? s.id}`} className="flex items-baseline gap-2 hover:underline">
              <span className="w-12 shrink-0 text-xs text-muted-foreground">
                {s.floating ? "—" : s.yearLabel ?? s.startYear ?? "?"}
              </span>
              <span className="truncate">{s.name}</span>
            </Link>
            {s.era && <p className="ml-14 text-[10px] text-muted-foreground">{STORY_ERA_LABELS[s.era] ?? s.era}</p>}
          </li>
        ))}
      </ol>
    </aside>
  );
}
