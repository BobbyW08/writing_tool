"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Timeline, {
  TimelineHeaders,
  DateHeader,
  type TimelineItemBase,
  type TimelineGroupBase,
} from "react-calendar-timeline";
import "react-calendar-timeline/dist/style.css";
import "./timeline-view.css";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ZoomOut, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { updateEventYearAction, updateEventLaneAction } from "@/lib/world/actions";
import { ITEM_WIDTH_YEARS, msToSortOrder, sortOrderToMs, yearToMs, msToYear, type TimeGap } from "@/lib/timeline-scale";
import { pickYearStep } from "@/lib/year-step";
import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";
import { TimelineMinimap } from "@/components/timeline-minimap";

export interface TimelineEventInput {
  id: string;
  title: string;
  slug: string | null;
  yearLabel: string | null;
  sortOrder: number;
  parentEventId: string | null;
  lane: number;
  eventType: string | null;
  importance: string | null;
}

export interface TimelineEraInput {
  code: string;
  name: string;
  startYear: number | null;
  endYear: number | null;
  color: string | null;
  imageUrl: string | null;
}

// Phase 13 Stage 4: the Master Timeline's story bands. Plain data, no board/graph shape needed --
// positions are computed fresh every render from startYear/endYear, same as every other timeline
// input (hard rule 15: layout belongs to the record's own fields here, not a board).
export interface TimelineStoryInput {
  code: string;
  name: string;
  startYear: number | null;
  endYear: number | null;
  yearLabel: string | null;
}

const TIMELINE_KEYS = {
  groupIdKey: "id",
  groupTitleKey: "title",
  groupRightTitleKey: "rightTitle",
  groupLabelKey: "title",
  itemIdKey: "id",
  itemTitleKey: "title",
  itemDivTitleKey: "title",
  itemGroupKey: "group",
  itemTimeStartKey: "start_time",
  itemTimeEndKey: "end_time",
};

const TIME_STEPS = { second: 3600, minute: 3600, hour: 24, day: 30, month: 12, year: 1 };

const DEFAULT_START = -5;
const DEFAULT_END = 65;
// Step B7: past this many visible years, child (sub-)events declutter the wide view and hide
// until zoomed back in -- the default view (DEFAULT_START to DEFAULT_END, 70 years) stays well
// under this, so they show normally at the view Bobby lands on.
const CHILD_EVENT_HIDE_SPAN_YEARS = 200;
const LINE_HEIGHT = 44;
const PRIMARY_HEADER_HEIGHT = 22;
const YEAR_HEADER_HEIGHT = 30;
const HEADER_HEIGHT = PRIMARY_HEADER_HEIGHT + YEAR_HEADER_HEIGHT;
const SIDEBAR_WIDTH = 72;
// Story lanes get their own id space, entirely separate from (numeric, >= 0) event lanes, so a
// drag or a canvas click can tell the two kinds of row apart by id alone.
const STORY_LANE_BASE = -1000;

const EVENT_TYPE_OPTIONS: MultiSelectOption[] = [
  { value: "celestial", label: "Celestial" },
  { value: "political", label: "Political" },
  { value: "battle", label: "Battle" },
  { value: "discovery", label: "Discovery" },
  { value: "death", label: "Death" },
  { value: "birth", label: "Birth" },
  { value: "journey", label: "Journey" },
  { value: "other", label: "Other" },
];

const EVENT_TYPE_COLOR: Record<string, string> = {
  celestial: "#7c3aed",
  political: "#2563eb",
  battle: "#dc2626",
  discovery: "#059669",
  death: "#44403c",
  birth: "#db2777",
  journey: "#d97706",
  other: "#6b7280",
};

function colorForEventType(eventType: string | null): string {
  return (eventType && EVENT_TYPE_COLOR[eventType]) || "var(--color-primary)";
}

function heightForImportance(importance: string | null): number {
  if (importance === "important") return 0.95;
  if (importance === "minor") return 0.55;
  return 0.78;
}

// A colored band's left-edge and width, as a percentage of the time axis currently on screen
// (clamped to [0, 100] so a band that only partly overlaps the visible range still renders).
function bandPercent(startMs: number, endMs: number, visibleStart: number, visibleEnd: number) {
  const span = visibleEnd - visibleStart;
  const left = Math.max(0, Math.min(100, ((startMs - visibleStart) / span) * 100));
  const right = Math.max(0, Math.min(100, ((endMs - visibleStart) / span) * 100));
  return { left, width: Math.max(0, right - left) };
}

export default function TimelineView({
  events,
  eras,
  stories = [],
  focusEraCode,
  gaps = [],
  highlightEventIds = null,
  highlightRange = null,
}: {
  events: TimelineEventInput[];
  eras: TimelineEraInput[];
  // Phase 13 Stage 4: the Master Timeline's story bands, one row per non-overlapping lane. Empty
  // by default so every other caller of this view (none currently pass stories) is unaffected.
  stories?: TimelineStoryInput[];
  focusEraCode?: string | null;
  gaps?: TimeGap[];
  // Step UX6b: "View in the master timeline" from an entry's own Timeline tab. Non-highlighted
  // events dim the same way a type filter does (never hidden -- the footer note on board 10
  // promises "still there") and the initial view zooms to highlightRange when given.
  highlightEventIds?: string[] | null;
  highlightRange?: { start: number; end: number } | null;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  // Gap-aware mapping: identity when `gaps` is empty, so every call site below behaves exactly
  // as it did before this feature existed. See lib/timeline-scale.ts.
  const toMs = useMemo(() => (year: number) => yearToMs(year, gaps), [gaps]);
  const toYear = useMemo(() => (ms: number) => msToYear(ms, gaps), [gaps]);

  const lanes = useMemo(() => {
    const used = new Set<number>([0, ...events.map((e) => e.lane)]);
    return [...used].sort((a, b) => a - b);
  }, [events]);

  const eventGroups: TimelineGroupBase[] = useMemo(
    () => lanes.map((lane) => ({ id: lane, title: `Lane ${lane}` })),
    [lanes],
  );

  // Greedy interval packing: a story only gets its own lane when its year range actually
  // overlaps another story already placed, so most of the time this is a single row.
  const storyBands = useMemo(() => {
    const placeable = stories.filter((s) => s.startYear != null);
    const sorted = [...placeable].sort((a, b) => a.startYear! - b.startYear!);
    const laneEnds: number[] = [];
    return sorted.map((s) => {
      const start = s.startYear!;
      // Match the rendered band's actual width (storyItems below) exactly, so the packing never
      // frees a lane sooner than the band drawn in it actually ends.
      const end = Math.max(s.endYear ?? start, start + ITEM_WIDTH_YEARS);
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
      if (lane === -1) { lane = laneEnds.length; laneEnds.push(end); }
      else laneEnds[lane] = end;
      return { ...s, start, end, lane };
    });
  }, [stories]);

  const storyLaneCount = useMemo(
    () => storyBands.reduce((max, b) => Math.max(max, b.lane + 1), 0),
    [storyBands],
  );

  const storyGroups: TimelineGroupBase[] = useMemo(
    () => Array.from({ length: storyLaneCount }, (_, i) => ({
      id: STORY_LANE_BASE - i,
      title: i === 0 ? "Stories" : `Stories ${i + 1}`,
    })),
    [storyLaneCount],
  );

  const storyItems: TimelineItemBase<number>[] = useMemo(
    () => storyBands.map((b) => ({
      id: `STORY-${b.code}`,
      group: STORY_LANE_BASE - b.lane,
      title: b.name,
      start_time: toMs(b.start),
      end_time: toMs(b.end), // already padded to at least ITEM_WIDTH_YEARS by storyBands above
      canResize: false,
      canMove: false,
    })),
    [storyBands, toMs],
  );

  const storyByCode = useMemo(() => new Map(storyBands.map((b) => [b.code, b])), [storyBands]);

  // Story rows always lead the sidebar, ahead of the event lanes, so Bobby sees what stories are
  // in play before the per-event lanes below them.
  const groups: TimelineGroupBase[] = useMemo(() => [...storyGroups, ...eventGroups], [storyGroups, eventGroups]);

  const [items, setItems] = useState<TimelineItemBase<number>[]>(() =>
    events.map((e) => ({
      id: e.id,
      group: e.lane,
      title: e.title,
      start_time: toMs(e.sortOrder),
      end_time: toMs(e.sortOrder + ITEM_WIDTH_YEARS),
      canResize: false,
      canMove: true,
    })),
  );

  useEffect(() => {
    setItems(
      events.map((e) => ({
        id: e.id,
        group: e.lane,
        title: e.title,
        start_time: toMs(e.sortOrder),
        end_time: toMs(e.sortOrder + ITEM_WIDTH_YEARS),
        canResize: false,
        canMove: true,
      })),
    );
  }, [events, toMs]);

  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const childrenByParent = useMemo(() => {
    const map = new Map<string, TimelineEventInput[]>();
    for (const e of events) {
      if (!e.parentEventId) continue;
      const list = map.get(e.parentEventId) ?? [];
      list.push(e);
      map.set(e.parentEventId, list);
    }
    return map;
  }, [events]);

  const focusEra = useMemo(
    () => (focusEraCode ? eras.find((e) => e.code === focusEraCode) ?? null : null),
    [eras, focusEraCode],
  );

  const [visibleRange, setVisibleRange] = useState(() => {
    if (highlightRange) {
      const padding = Math.max((highlightRange.end - highlightRange.start) * 0.25, 10);
      return { start: toMs(highlightRange.start - padding), end: toMs(highlightRange.end + padding) };
    }
    if (focusEra && focusEra.startYear != null) {
      const padding = Math.max(((focusEra.endYear ?? focusEra.startYear) - focusEra.startYear) * 0.25, 10);
      return {
        start: toMs(focusEra.startYear - padding),
        end: toMs((focusEra.endYear ?? focusEra.startYear) + padding),
      };
    }
    return { start: toMs(DEFAULT_START), end: toMs(DEFAULT_END) };
  });
  // react-calendar-timeline only reads visibleTimeStart/End props once, at mount — they
  // aren't reactive after that. Programmatic zoom (click-to-zoom, reset view, jump-to-era)
  // has to call the instance's own updateScrollCanvas method directly. The library's public
  // ref type doesn't expose it, but the underlying class instance has it — cast around the
  // narrow type rather than not zooming at all.
  const timelineRef = useRef<{ updateScrollCanvas?: (start: number, end: number) => void } | null>(null);

  function goToRange(start: number, end: number) {
    setVisibleRange({ start, end });
    timelineRef.current?.updateScrollCanvas?.(start, end);
  }

  // Fix 3: jump-to-year and +/-100 year navigation, so moving across a wide span doesn't require
  // repeated dragging. Both keep the current zoom (span width) and re-center it on a target year.
  function centerOnYear(year: number) {
    const spanMs = visibleRange.end - visibleRange.start;
    const centerMs = toMs(year);
    goToRange(centerMs - spanMs / 2, centerMs + spanMs / 2);
  }

  function shiftYears(deltaYears: number) {
    const centerYear = toYear((visibleRange.start + visibleRange.end) / 2);
    centerOnYear(centerYear + deltaYears);
  }

  const minZoom = useMemo(() => sortOrderToMs(2) - sortOrderToMs(0), []); // don't zoom in past ~2 "years"
  const maxZoom = useMemo(() => sortOrderToMs(2200) - sortOrderToMs(-100), []); // full range

  // Step B7: hide child events once the visible span is wide, declared relative to `items` (the
  // draggable source of truth, mutated locally by handleItemMove) rather than filtering `items`
  // itself, so an in-flight drag's optimistic update keeps working unchanged. A highlighted child
  // (UX6b's `?highlight=`) always shows regardless of zoom.
  const childEventHideSpanMs = useMemo(() => sortOrderToMs(CHILD_EVENT_HIDE_SPAN_YEARS) - sortOrderToMs(0), []);
  const visibleItems = useMemo(() => {
    const base =
      visibleRange.end - visibleRange.start <= childEventHideSpanMs
        ? items
        : items.filter((it) => {
            const ev = eventById.get(String(it.id));
            if (!ev?.parentEventId) return true;
            return highlightEventIds != null && highlightEventIds.includes(String(it.id));
          });
    return [...storyItems, ...base];
  }, [items, visibleRange, childEventHideSpanMs, eventById, highlightEventIds, storyItems]);

  // Ctrl/pinch-to-zoom on the timeline scrolls the page behind it unless we stop the
  // wheel event ourselves — react-calendar-timeline's own handler doesn't prevent the
  // browser's default scroll, and React's onWheel is passive by default so e.preventDefault()
  // there is a no-op. A native, non-passive listener is the only way to actually stop it.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Era bands are a custom overlay, not a react-calendar-timeline feature — the library has no
  // concept of a full-height colored background span. Positioned in the same percent-of-visible-
  // range space the library itself scrolls/zooms in, so it tracks onTimeChange exactly.
  const [canvasWidthPx, setCanvasWidthPx] = useState(0);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setCanvasWidthPx(Math.max(0, el.clientWidth - SIDEBAR_WIDTH));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fix 1: at low zoom, a year label every single year piles on top of its neighbors. Step up to
  // every 2nd, 5th, 10th... year as the on-screen spacing between year columns shrinks below a
  // readable width, based on the span of (compressed) years actually visible right now.
  const visibleYearSpan = useMemo(
    () => Math.max(1, msToSortOrder(visibleRange.end) - msToSortOrder(visibleRange.start)),
    [visibleRange],
  );
  const yearStep = useMemo(
    () => pickYearStep(canvasWidthPx / visibleYearSpan),
    [canvasWidthPx, visibleYearSpan],
  );
  const timeSteps = useMemo(() => ({ ...TIME_STEPS, year: yearStep }), [yearStep]);

  // Search and filter (W2 polish): search zooms to a matching event, the type filter dims
  // non-matching items without changing the layout (so lanes/groups never shift under a filter).
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string[]>([]);

  const searchMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return events.filter((e) => e.title.toLowerCase().includes(q)).slice(0, 8);
  }, [search, events]);

  const [yearInput, setYearInput] = useState("");

  function handleJumpToYear() {
    const year = Number.parseInt(yearInput, 10);
    if (Number.isFinite(year)) centerOnYear(year);
  }

  function zoomToEvent(ev: TimelineEventInput) {
    const children = childrenByParent.get(ev.id) ?? [];
    const sortOrders = [ev.sortOrder, ...children.map((c) => c.sortOrder)];
    const min = Math.min(...sortOrders);
    const max = Math.max(...sortOrders);
    const padding = Math.max((max - min) * 0.2, 3);
    goToRange(toMs(min - padding), toMs(max + ITEM_WIDTH_YEARS + padding));
  }

  // Mini-map: the full navigable range (padded a little past the earliest/latest event) and a
  // tick per event, in the same compressed-ms space the main canvas scrolls in.
  const { totalStart, totalEnd } = useMemo(() => {
    const years = [...events.map((e) => e.sortOrder), ...storyBands.flatMap((b) => [b.start, b.end])];
    const minYear = Math.min(DEFAULT_START, ...years) - 10;
    const maxYear = Math.max(DEFAULT_END, ...years.map((y) => y + ITEM_WIDTH_YEARS)) + 10;
    return { totalStart: toMs(minYear), totalEnd: toMs(maxYear) };
  }, [events, storyBands, toMs]);
  const tickPositions = useMemo(() => events.map((e) => toMs(e.sortOrder)), [events, toMs]);

  function handleItemMove(itemId: string | number, dragTime: number, newGroupOrder: number) {
    const id = String(itemId);
    if (id.startsWith("STORY-")) return; // story bands aren't draggable (canMove: false already blocks this, belt and suspenders)
    const newSortOrder = Math.round(toYear(dragTime));
    const candidateLane = groups[newGroupOrder]?.id as number | undefined;
    // Dropping an event onto a story row is not a valid lane -- keep the year change but leave
    // the event in its current lane rather than parking it in the Stories row.
    const newLane = candidateLane != null && candidateLane >= 0 ? candidateLane : undefined;
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              start_time: toMs(newSortOrder),
              end_time: toMs(newSortOrder + ITEM_WIDTH_YEARS),
              group: newLane ?? it.group,
            }
          : it,
      ),
    );

    const ev = eventById.get(id);
    updateEventYearAction(id, newSortOrder).catch(() => {
      toast.error(`Couldn't save the new position for "${ev?.title ?? id}".`);
    });
    if (newLane != null && newLane !== ev?.lane) {
      updateEventLaneAction(id, newLane).catch(() => {
        toast.error(`Couldn't save the new lane for "${ev?.title ?? id}".`);
      });
    }

    if (ev?.yearLabel) {
      toast(`Moved "${ev.title}" to position ~${newSortOrder}`, {
        description: `Its label still says "${ev.yearLabel}" — update it if that no longer fits.`,
        action: { label: "Edit event", onClick: () => router.push(`/events/${ev.slug}`) },
      });
    }
  }

  // Single click zooms to fit the event (and its sub-events, if any) or story span; double click opens it.
  function handleItemClick(itemId: string | number) {
    const id = String(itemId);
    if (id.startsWith("STORY-")) {
      const story = storyByCode.get(id.slice("STORY-".length));
      if (story) goToRange(toMs(story.start - 3), toMs(story.end + 3));
      return;
    }
    const ev = eventById.get(id);
    if (ev) zoomToEvent(ev);
  }

  function handleItemDoubleClick(itemId: string | number) {
    const id = String(itemId);
    if (id.startsWith("STORY-")) {
      router.push(`/stories/${id.slice("STORY-".length)}`);
      return;
    }
    const ev = eventById.get(id);
    if (ev?.slug) router.push(`/events/${ev.slug}`);
  }

  // Click empty space to add an event at that year and lane. A click in a story row has no
  // "new event" meaning (hard rule 18: boxes are records, stories aren't created from the
  // timeline), so it's a no-op there.
  function handleCanvasClick(groupId: string | number, time: number) {
    if (typeof groupId === "number" && groupId < 0) return;
    const year = Math.round(toYear(time));
    router.push(`/events/new?startYear=${year}&lane=${groupId}`);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => goToRange(toMs(DEFAULT_START), toMs(DEFAULT_END))}>
          <ZoomOut className="size-4" /> Reset view
        </Button>

        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="sm" onClick={() => shiftYears(-100)} title="Back 100 years">
            <ChevronLeft className="size-4" /> 100
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => shiftYears(100)} title="Forward 100 years">
            100 <ChevronRight className="size-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Input
            value={yearInput}
            onChange={(e) => setYearInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleJumpToYear(); }}
            placeholder="Jump to year..."
            inputMode="numeric"
            className="h-9 w-32 text-sm"
          />
          <Button type="button" variant="outline" size="sm" onClick={handleJumpToYear}>
            Go
          </Button>
        </div>

        <div className="relative w-56">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setSearchOpen(true); }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
              placeholder="Jump to an event..."
              className="h-9 pl-7 text-sm"
            />
          </div>
          {searchOpen && searchMatches.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full rounded-md border bg-popover shadow-md">
              {searchMatches.map((ev) => (
                <li key={ev.id}>
                  <button
                    type="button"
                    className="block w-full truncate px-2.5 py-1.5 text-left text-sm hover:bg-accent"
                    onMouseDown={(e) => { e.preventDefault(); zoomToEvent(ev); setSearch(ev.title); setSearchOpen(false); }}
                  >
                    {ev.title}
                    {ev.yearLabel && <span className="ml-1.5 text-xs text-muted-foreground">{ev.yearLabel}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="w-64">
          <MultiSelect options={EVENT_TYPE_OPTIONS} selected={typeFilter} onChange={setTypeFilter} placeholder="Filter by event type" />
        </div>
      </div>

      <div ref={containerRef} className="relative rounded-md border">
        {/* Era bands: positioned behind the timeline's own rows/grid (those sit at z-index 30-88). */}
        <div
          className="pointer-events-none absolute z-0 overflow-hidden"
          style={{ left: SIDEBAR_WIDTH, top: HEADER_HEIGHT, width: canvasWidthPx, height: groups.length * LINE_HEIGHT }}
        >
          {eras.map((era) => {
            if (era.startYear == null) return null;
            const startMs = toMs(era.startYear);
            const endMs = toMs(era.endYear ?? era.startYear + 1);
            const { left, width } = bandPercent(startMs, endMs, visibleRange.start, visibleRange.end);
            if (width <= 0) return null;
            return (
              <div
                key={era.code}
                className="absolute top-0 h-full overflow-hidden border-x border-black/10"
                style={{ left: `${left}%`, width: `${width}%` }}
                title={era.name}
              >
                {/* Step B5: era.imageUrl renders behind the band, color is the fallback when there's no image. */}
                <div
                  className="absolute inset-0"
                  style={
                    era.imageUrl
                      ? { backgroundImage: `url(${era.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center", opacity: 0.35 }
                      : { backgroundColor: era.color ?? "var(--color-muted)", opacity: 0.25 }
                  }
                />
                <span className="absolute left-1 top-0.5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-foreground/70">
                  {era.name}
                </span>
              </div>
            );
          })}
        </div>

        {/* Gap markers: a thin torn-looking divider over each compressed span, same overlay
            technique as era bands. Drawn above era bands (z-10) since a gap matters more. */}
        <div
          className="pointer-events-none absolute z-10 overflow-hidden"
          style={{ left: SIDEBAR_WIDTH, top: HEADER_HEIGHT, width: canvasWidthPx, height: groups.length * LINE_HEIGHT }}
        >
          {gaps.map((gap, i) => {
            const startMs = toMs(gap.fromYear);
            const endMs = toMs(gap.toYear);
            const { left, width } = bandPercent(startMs, endMs, visibleRange.start, visibleRange.end);
            if (width <= 0) return null;
            return (
              <div
                key={i}
                className="absolute top-0 flex h-full items-center justify-center border-x-2 border-dashed border-amber-500/60 bg-amber-500/10"
                style={{ left: `${left}%`, width: `${width}%` }}
                title={`${gap.label} (${gap.fromYear}–${gap.toYear})`}
              >
                <span className="rotate-90 whitespace-nowrap text-[9px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                  {gap.label}
                </span>
              </div>
            );
          })}
        </div>

        <Timeline
          ref={timelineRef as never}
          groups={groups}
          items={visibleItems}
          keys={TIMELINE_KEYS}
          visibleTimeStart={visibleRange.start}
          visibleTimeEnd={visibleRange.end}
          onTimeChange={(start, end, updateScrollCanvas) => {
            setVisibleRange({ start, end });
            updateScrollCanvas(start, end);
          }}
          onItemMove={handleItemMove}
          onItemClick={handleItemClick}
          onItemDoubleClick={handleItemDoubleClick}
          onCanvasClick={handleCanvasClick}
          itemRenderer={({ item, itemContext, getItemProps }) => {
            const itemId = String(item.id);
            const isStory = itemId.startsWith("STORY-");
            const ev = eventById.get(itemId);
            const color = isStory ? "#0f766e" : colorForEventType(ev?.eventType ?? null);
            // getItemProps computes and owns the outer wrapper's top/height (its row-stacking
            // math) — any top/height passed in here gets silently overwritten back to its own
            // value. Importance-driven sizing has to live on an inner div instead, which the
            // library never touches.
            const scale = isStory ? 0.9 : heightForImportance(ev?.importance ?? null);
            // Story bands are a different layer from the event-type filter and the UX6b
            // event-level highlight -- they stay fully visible regardless of either.
            const dimmed = !isStory && (
              (typeFilter.length > 0 && !(ev?.eventType && typeFilter.includes(ev.eventType)))
              || (highlightEventIds != null && highlightEventIds.length > 0 && !highlightEventIds.includes(itemId))
            );
            const { key, ...itemProps } = getItemProps({
              style: { backgroundColor: "transparent", border: "none" },
            });
            return (
              <div key={key} {...itemProps}>
                <div
                  className="rct-item-content flex items-center"
                  style={{
                    maxWidth: itemContext.dimensions.width, height: `${scale * 100}%`, margin: "auto 0",
                    backgroundColor: color, borderColor: color, borderRadius: 4, color: "var(--color-primary-foreground)",
                    opacity: dimmed ? 0.25 : 1,
                  }}
                >
                  {itemContext.title}
                </div>
              </div>
            );
          }}
          canMove
          canResize={false}
          canChangeGroup
          stackItems
          lineHeight={LINE_HEIGHT}
          itemHeightRatio={1}
          sidebarWidth={SIDEBAR_WIDTH}
          rightSidebarWidth={0}
          minZoom={minZoom}
          maxZoom={maxZoom}
          timeSteps={timeSteps}
        >
          <TimelineHeaders>
            <DateHeader
              unit="primaryHeader"
              height={PRIMARY_HEADER_HEIGHT}
              intervalRenderer={(props) => {
                if (!props) return null;
                const { key, ...intervalProps } = props.getIntervalProps();
                const startYear = Math.round(toYear(props.intervalContext.interval.startTime.valueOf()));
                const endYear = Math.round(toYear(props.intervalContext.interval.endTime.valueOf()));
                return (
                  <div key={key} {...intervalProps} className="rct-dateHeader rct-dateHeader-primary">
                    {`Year ${startYear}–${endYear}`}
                  </div>
                );
              }}
            />
            <DateHeader
              unit="year"
              height={YEAR_HEADER_HEIGHT}
              labelFormat={([start]) => `Year ${Math.round(toYear(start.valueOf()))}`}
              intervalRenderer={(props) => {
                if (!props) return null;
                const { key, ...intervalProps } = props.getIntervalProps();
                return (
                  <div key={key} {...intervalProps} className="rct-dateHeader">
                    {props.intervalContext.intervalText}
                  </div>
                );
              }}
            />
          </TimelineHeaders>
        </Timeline>
      </div>

      <div style={{ marginLeft: SIDEBAR_WIDTH }}>
        <TimelineMinimap
          totalStart={totalStart}
          totalEnd={totalEnd}
          visibleStart={visibleRange.start}
          visibleEnd={visibleRange.end}
          tickPositions={tickPositions}
          onNavigate={goToRange}
        />
      </div>
    </div>
  );
}
