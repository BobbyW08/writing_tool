"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { STORY_ERAS, STORY_STAGES, STORY_ERA_LABELS, STORY_STAGE_LABELS, floatingRangeText } from "@/lib/stories";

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

type WritingListItem = { id: number; code: string; name: string; kind: string };
type TimelineItem = { code: string; name: string; startYear: number | null; yearLabel: string | null };
type InvolvedEntry = { code: string; name: string; collection: string | null };

export type StoryDetail = {
  story: StoryRow;
  writingList: WritingListItem[];
  timelineSnapshot: TimelineItem[];
  involved: InvolvedEntry[];
  prev: StoryRow | null;
  next: StoryRow | null;
  unk: boolean;
};

const KIND_LABELS: Record<string, string> = { chapter: "Chapter", scene: "Scene", snippet: "Snippet" };

// Phase 14 item 7: a filter bar at the top of the Stories list (stage, era, free text), on top of
// the existing table-of-contents layout -- filtering is client-side over data the page already
// fetched, no refetch on every keystroke.
export function StoriesList({ details }: { details: StoryDetail[] }) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [era, setEra] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return details.filter(({ story: s }) => {
      if (stage && s.stage !== stage) return false;
      if (era && s.era !== era) return false;
      if (q && !s.name.toLowerCase().includes(q) && !(s.summary ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [details, query, stage, era]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by name or summary"
          className="w-64 rounded border bg-background px-2 py-1 text-sm"
        />
        <select value={stage} onChange={(e) => setStage(e.target.value)} className="rounded border bg-background px-2 py-1 text-sm">
          <option value="">Any stage</option>
          {STORY_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select value={era} onChange={(e) => setEra(e.target.value)} className="rounded border bg-background px-2 py-1 text-sm">
          <option value="">Any era</option>
          {STORY_ERAS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
        </select>
        {(query || stage || era) && (
          <button
            type="button"
            onClick={() => { setQuery(""); setStage(""); setEra(""); }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        )}
        <span className="text-xs text-muted-foreground">{filtered.length} of {details.length}</span>
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground">No stories match this filter.</p>
        ) : (
          filtered.map(({ story: s, writingList, timelineSnapshot, involved, prev, next, unk }) => (
            <section key={s.id} className="space-y-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Link href={`/stories/${s.code ?? s.id}`} className="text-lg font-semibold hover:underline">
                      {s.name}
                    </Link>
                    {unk && (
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
          ))
        )}
      </div>
    </div>
  );
}
