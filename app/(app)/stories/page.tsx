import Link from "next/link";
import { getCollectionList, getRelationshipsByCode, getEventsForStory, getBeatsForStory, buildCodeMap, isUnk } from "@/lib/world/queries";
import { getWritingListByStory } from "@/lib/studio/queries";
import { STORY_ERA_LABELS, STORY_STAGE_LABELS, floatingRangeText } from "@/lib/stories";

type StoryRow = {
  id: number;
  code?: string | null;
  name: string;
  summary?: string | null;
  stage?: string | null;
  era?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  yearLabel?: string | null;
  floating?: boolean | null;
  tagIds?: number[] | null;
};

type RelRow = { fromCode: string; fromCollection: string; toCode: string; toCollection: string };

const KIND_LABELS: Record<string, string> = { chapter: "Chapter", scene: "Scene", snippet: "Snippet" };

// Phase 13 Stage 4 Task 5: the Stories list becomes a table-of-contents view -- stage, chapters,
// summary, involved entities/events, a compact timeline snapshot, and prev/next in timeline order
// -- instead of the generic sortable-table collection view every other entity type still uses.
export default async function StoriesPage() {
  const { docs } = await getCollectionList("stories");
  const stories = docs as unknown as StoryRow[];

  const sortedByTimeline = [...stories].sort((a, b) => {
    const ay = a.startYear ?? Infinity;
    const by = b.startYear ?? Infinity;
    return ay !== by ? ay - by : a.name.localeCompare(b.name);
  });
  const orderIndex = new Map(sortedByTimeline.map((s, i) => [s.id, i]));

  const details = await Promise.all(
    stories.map(async (s) => {
      const code = s.code ?? "";
      const [writingList, events, beats, rels] = await Promise.all([
        getWritingListByStory(s.id),
        getEventsForStory(s.id) as Promise<{ code: string; name: string; startYear: number | null; yearLabel: string | null }[]>,
        getBeatsForStory(s.id) as Promise<{ code: string; name: string; startYear: number | null; yearLabel: string | null; state: string }[]>,
        code ? getRelationshipsByCode(code) : Promise.resolve({ from: [] as RelRow[], to: [] as RelRow[] }),
      ]);

      const plannedBeats = beats.filter((b) => b.state !== "promoted");
      const timelineSnapshot = [
        ...events.map((e) => ({ code: e.code, name: e.name, startYear: e.startYear, yearLabel: e.yearLabel })),
        ...plannedBeats.map((b) => ({ code: b.code, name: b.name, startYear: b.startYear, yearLabel: b.yearLabel })),
      ].sort((a, b) => (a.startYear ?? Infinity) - (b.startYear ?? Infinity));

      const involvedCodes = [
        ...(rels.from as RelRow[]).map((r) => r.toCode),
        ...(rels.to as RelRow[]).map((r) => r.fromCode),
      ];
      const codeMap = await buildCodeMap([involvedCodes.join(" ")]);
      const involved = involvedCodes
        .map((c) => ({ code: c, name: codeMap[c]?.name ?? c, collection: codeMap[c]?.collection ?? null }))
        .filter((e, i, arr) => arr.findIndex((o) => o.code === e.code) === i);

      const i = orderIndex.get(s.id) ?? 0;
      const prev = i > 0 ? sortedByTimeline[i - 1] : null;
      const next = i < sortedByTimeline.length - 1 ? sortedByTimeline[i + 1] : null;

      return { story: s, writingList, timelineSnapshot, involved, prev, next };
    }),
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Stories</h1>
        <Link href="/stories/new" className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent">
          + New
        </Link>
      </div>

      <div className="space-y-4">
        {details.map(({ story: s, writingList, timelineSnapshot, involved, prev, next }) => (
          <section key={s.id} className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Link href={`/stories/${s.code ?? s.id}`} className="text-lg font-semibold hover:underline">
                    {s.name}
                  </Link>
                  {isUnk(s.tagIds ?? null) && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800 dark:bg-amber-900/40 dark:text-amber-400">
                      UNK
                    </span>
                  )}
                </div>
                <p className="font-mono text-xs text-muted-foreground">{s.code}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {s.era && <span className="text-xs text-muted-foreground">{STORY_ERA_LABELS[s.era] ?? s.era}</span>}
                {s.stage && (
                  <span className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
                    {STORY_STAGE_LABELS[s.stage] ?? s.stage}
                  </span>
                )}
              </div>
            </div>

            {s.summary && <p className="text-sm text-muted-foreground">{s.summary}</p>}
            {s.floating && (
              <p className="text-xs italic text-muted-foreground">
                Floating -- no fixed place on the timeline yet.
                {floatingRangeText(s.startYear, s.endYear) && ` ${floatingRangeText(s.startYear, s.endYear)}.`}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Chapters ({writingList.length})
                </p>
                {writingList.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">Nothing written yet.</p>
                ) : (
                  <ul className="space-y-0.5">
                    {writingList.slice(0, 5).map((w) => (
                      <li key={w.id}>
                        <Link href={`/write/${w.code}`} className="hover:underline">
                          {w.name || "Untitled"}
                        </Link>
                        <span className="ml-1 text-xs text-muted-foreground">{KIND_LABELS[w.kind] ?? w.kind}</span>
                      </li>
                    ))}
                    {writingList.length > 5 && (
                      <li className="text-xs text-muted-foreground">+{writingList.length - 5} more</li>
                    )}
                  </ul>
                )}
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Timeline ({timelineSnapshot.length})
                </p>
                {timelineSnapshot.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">Nothing placed yet.</p>
                ) : (
                  <ol className="space-y-0.5">
                    {timelineSnapshot.slice(0, 5).map((item) => (
                      <li key={item.code} className="truncate">
                        <span className="text-xs text-muted-foreground">{item.yearLabel ?? item.startYear ?? "?"}</span>{" "}
                        {item.name}
                      </li>
                    ))}
                    {timelineSnapshot.length > 5 && (
                      <li className="text-xs text-muted-foreground">+{timelineSnapshot.length - 5} more</li>
                    )}
                  </ol>
                )}
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Involved ({involved.length})
                </p>
                {involved.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">Nothing linked yet.</p>
                ) : (
                  <ul className="flex flex-wrap gap-1">
                    {involved.slice(0, 8).map((e) => (
                      <li key={e.code}>
                        <Link
                          href={e.collection ? `/${e.collection}/${e.code}` : "#"}
                          className="rounded border px-1.5 py-0.5 text-xs hover:bg-accent"
                        >
                          {e.name}
                        </Link>
                      </li>
                    ))}
                    {involved.length > 8 && (
                      <li className="px-1 py-0.5 text-xs text-muted-foreground">+{involved.length - 8} more</li>
                    )}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
              {prev ? (
                <Link href={`/stories/${prev.code ?? prev.id}`} className="hover:underline">
                  &larr; {prev.name}
                </Link>
              ) : <span />}
              {next ? (
                <Link href={`/stories/${next.code ?? next.id}`} className="hover:underline">
                  {next.name} &rarr;
                </Link>
              ) : <span />}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
