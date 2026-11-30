import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { movedTo } from "@/lib/codes-history";
import { getStoryByCode, getBeatsForStory, resolveLinkEntries, getOverlappingStories } from "@/lib/world/queries";
import { sheetAnswers } from "@/lib/sheets/answers";
import { PLOT_TEMPLATE_KEY } from "@/lib/sheets/templates";
import { BeatsBoard, type BoardBeat } from "@/components/beats-board";

export default async function StoryBeatsPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const doc = await getStoryByCode(code) as { id: number; code: string; name: string; status?: string | null; details?: { label: string; value?: string | null; id?: string | null }[] | null } | null;
  if (!doc) {
    const moved = await movedTo(code);
    if (moved) redirect(`${moved}/beats`);
    notFound();
  }

  const rawBeats = await getBeatsForStory(doc.id) as unknown as {
    id: number; code: string; name: string; summary: string | null; state: string; stage: string | null; promotedToEventId: number | null;
  }[];
  const promotedIds = rawBeats.filter((b) => b.promotedToEventId != null).map((b) => b.promotedToEventId as number);
  const promotedEvents = promotedIds.length
    ? await resolveLinkEntries(promotedIds.map((id) => ({ entryCollection: "events", entryId: id })))
    : [];
  const eventCodeByEntryId = new Map(promotedEvents.map((e) => [e.id, e.code]));

  const beats: BoardBeat[] = rawBeats.map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name,
    summary: b.summary,
    state: b.state,
    stage: b.stage,
    promotedEventCode: b.promotedToEventId != null ? eventCodeByEntryId.get(b.promotedToEventId) ?? null : null,
  }));

  const answers = sheetAnswers(doc.details);
  const templateId = answers[PLOT_TEMPLATE_KEY] ?? null;
  const overlapping = await getOverlappingStories(doc.id);

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href={`/stories/${doc.code}`} className="text-sm text-muted-foreground hover:underline">
          {doc.name}
        </Link>
        <h1 className="text-2xl font-semibold">Story Builder</h1>
        <p className="text-sm text-muted-foreground">
          Plan beats for this story. A beat is plan, not canon, until you promote it to an event.
        </p>
        {doc.status === "locked" && (
          <span className="mt-1 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold uppercase text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
            Locked (canon)
          </span>
        )}
      </div>

      {overlapping.length > 0 && (
        <div className="rounded-md border bg-muted/10 p-3 text-xs">
          <p className="mb-1 font-semibold text-muted-foreground">Also happening around here</p>
          <ul className="space-y-1">
            {overlapping.map((o) => (
              <li key={o.code}>
                <Link href={`/stories/${o.code}`} className="font-medium hover:underline">{o.name}</Link>
                <span className="text-muted-foreground">
                  {" "}({o.code}, {o.yearLabel ?? (o.startYear != null ? `years ${o.startYear}${o.endYear != null && o.endYear !== o.startYear ? `-${o.endYear}` : ""}` : "no year set")}) --{" "}
                  {o.sharedCharacters.map((c) => c.name).join(", ")} also {o.sharedCharacters.length > 1 ? "appear" : "appears"} here
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <BeatsBoard storyCode={doc.code} storyId={doc.id} templateId={templateId} beats={beats} />
    </div>
  );
}
