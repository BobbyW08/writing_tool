import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { movedTo } from "@/lib/codes-history";
import { getStoryByCode, getStoryCanvasBoard, getCanvasBeats, getShelfEntries, type BoardNodePositions } from "@/lib/world/queries";
import { createEntityAction } from "@/lib/world/actions";
import { StoryBuilderCanvas } from "@/components/story-builder-canvas";

// Phase 14 item 5: the canvas is scoped to one story, not shared across every story (step SB2's
// original design). Each story gets its own board (code D, kind = story_canvas, parentId = the
// story's id), created lazily on first open -- same lazy-create pattern SB2 used for the old
// singleton. Beats with no story yet still show up here (lib/world/queries.ts's getCanvasBeats)
// so they stay draggable/mergeable into this story.
export default async function StoryBuilderCanvasPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const story = await getStoryByCode(code);
  if (!story) {
    const moved = await movedTo(code);
    if (moved) redirect(moved);
    notFound();
  }
  const storyId = (story as unknown as { id: number }).id;
  const storyName = (story as unknown as { name: string }).name;

  let board = await getStoryCanvasBoard(storyId);
  if (!board) {
    await createEntityAction("boards", { kind: "story_canvas", name: `${storyName} — canvas`, parentId: storyId });
    board = await getStoryCanvasBoard(storyId);
  }
  if (!board) {
    return <p className="text-sm text-destructive">Could not create this story&apos;s canvas board.</p>;
  }

  const [beats, entries] = await Promise.all([getCanvasBeats(storyId), getShelfEntries()]);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex gap-1.5 text-sm text-muted-foreground">
            <Link href="/story-builder/pick" className="hover:underline">Stories</Link>
            <span>/</span>
            <Link href={`/story-builder/${code}`} className="hover:underline">{storyName}</Link>
            <span>/</span>
            <span>Canvas</span>
          </div>
          <h1 className="text-2xl font-semibold">{storyName}</h1>
          <p className="text-sm text-muted-foreground">
            Drag to pan, scroll to pan, ctrl/pinch-scroll to zoom. Double-click, or press N, to add an idea.
          </p>
        </div>
      </div>

      <StoryBuilderCanvas
        boardId={board.id}
        initialViewport={board.viewport}
        initialBeats={beats}
        initialEntries={entries}
        initialNodePositions={(board.nodePositions ?? {}) as BoardNodePositions}
      />
    </div>
  );
}
