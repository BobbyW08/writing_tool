import Link from "next/link";
import { getCollectionList, getRelationshipsByCode, getEventsForStory, getBeatsForStory, buildCodeMap, isUnk } from "@/lib/world/queries";
import { getWritingListByStory } from "@/lib/studio/queries";
import { StoriesList } from "@/components/stories-list";
import { StoriesTimelineRail } from "@/components/stories-timeline-rail";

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

// Phase 13 Stage 4 Task 5: the Stories list is a table-of-contents view -- stage, chapters,
// summary, involved entities/events, a compact timeline snapshot, and prev/next in timeline order
// -- instead of the generic sortable-table collection view every other entity type still uses.
// Phase 14 item 7 adds a filter bar (stage/era/text, components/stories-list.tsx) and a timeline
// rail down the side (components/stories-timeline-rail.tsx).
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

      return { story: s, writingList, timelineSnapshot, involved, prev, next, unk: isUnk(s.tagIds ?? null) };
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

      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <StoriesList details={details} />
        </div>
        <StoriesTimelineRail stories={sortedByTimeline} />
      </div>
    </div>
  );
}
