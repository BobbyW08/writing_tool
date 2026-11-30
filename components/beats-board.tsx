"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { DndContext, useDraggable, useDroppable, useSensor, useSensors, PointerSensor, type DragEndEvent } from "@dnd-kit/core";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  createBeatAction,
  updateBeatStageAction,
  promoteBeatToEventAction,
  deleteEntityAction,
  saveSheetAnswerAction,
} from "@/lib/world/actions";
import { generateBeatCardsAction } from "@/lib/ai/actions";
import type { BeatCard } from "@/lib/ai/beats";
import { PLOT_TEMPLATES, PLOT_TEMPLATE_KEY, plotTemplateById } from "@/lib/sheets/templates";
import { StoryBuilderBoxPopup, type BoxPopupTarget } from "@/components/story-builder-box-popup";

export type BoardBeat = {
  id: number;
  code: string;
  name: string;
  summary: string | null;
  state: string;
  stage: string | null;
  promotedEventCode: string | null;
};

const UNPLACED = "__unplaced__";
const STATE_LABEL: Record<string, string> = { idea: "Idea", planned: "Planned", promoted: "Promoted" };

function BeatCard({ beat, onOpen, onChanged }: { beat: BoardBeat; onOpen: () => void; onChanged: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: beat.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: isDragging ? 10 : undefined } : undefined;
  const [pending, startTransition] = useTransition();

  function promote() {
    startTransition(async () => {
      const result = await promoteBeatToEventAction(beat.id);
      if (result.ok) {
        toast.success("Promoted to an event.");
        onChanged();
      } else {
        toast.error(result.error);
      }
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await deleteEntityAction("beats", beat.id);
      if (result.ok) onChanged();
      else toast.error(result.error);
    });
  }

  return (
    <div ref={setNodeRef} style={style} className={`space-y-1.5 rounded-md border bg-background p-2 text-xs ${isDragging ? "opacity-50" : ""}`}>
      <div className="flex items-center gap-1.5">
        <span {...listeners} {...attributes} className="cursor-grab font-mono text-[10px] text-muted-foreground" title="Drag to move">
          {beat.code}
        </span>
        <Badge variant={beat.state === "promoted" ? "secondary" : "outline"} className="text-[9px]">
          {STATE_LABEL[beat.state] ?? beat.state}
        </Badge>
        {beat.promotedEventCode && (
          <Link href={`/events/${beat.promotedEventCode}`} className="text-[10px] text-muted-foreground hover:underline">
            {beat.promotedEventCode}
          </Link>
        )}
      </div>
      <button type="button" onClick={onOpen} className="block text-left font-medium leading-snug hover:underline">
        {beat.name}
      </button>
      {beat.summary && <p className="text-muted-foreground">{beat.summary}</p>}
      <div className="flex gap-1 pt-0.5">
        {beat.state !== "promoted" && (
          <Button type="button" size="sm" variant="ghost" className="h-5 px-1 text-[10px]" disabled={pending} onClick={promote}>
            Promote
          </Button>
        )}
        <Button type="button" size="sm" variant="ghost" className="h-5 px-1 text-[10px]" disabled={pending} onClick={remove}>
          Delete
        </Button>
      </div>
    </div>
  );
}

function Column({
  stage,
  label,
  hint,
  beats,
  onOpen,
  onChanged,
  onAdd,
}: {
  stage: string;
  label: string;
  hint?: string;
  beats: BoardBeat[];
  onOpen: (beat: BoardBeat) => void;
  onChanged: () => void;
  onAdd: (stage: string, name: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  function submitAdd() {
    if (!name.trim()) { setAdding(false); return; }
    onAdd(stage === UNPLACED ? "" : stage, name.trim());
    setName("");
    setAdding(false);
  }

  return (
    <div className="flex w-56 shrink-0 flex-col gap-2">
      <div>
        <p className="text-xs font-semibold">{label}</p>
        {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
      </div>
      <div ref={setNodeRef} className={`min-h-24 flex-1 space-y-1.5 rounded-md border p-1.5 ${isOver ? "bg-accent/40" : "bg-muted/5"}`}>
        {beats.map((b) => (
          <BeatCard key={b.id} beat={b} onOpen={() => onOpen(b)} onChanged={onChanged} />
        ))}
      </div>
      {adding ? (
        <div className="flex gap-1">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submitAdd(); if (e.key === "Escape") setAdding(false); }}
            onBlur={submitAdd}
            placeholder="Beat name"
            className="w-full rounded border bg-background px-2 py-1 text-xs"
          />
        </div>
      ) : (
        <Button type="button" size="sm" variant="ghost" className="h-6 justify-start px-1 text-xs" onClick={() => setAdding(true)}>
          + Add beat
        </Button>
      )}
    </div>
  );
}

export function BeatsBoard({
  storyCode,
  storyId,
  templateId,
  beats: initialBeats,
}: {
  storyCode: string;
  storyId: number;
  templateId: string | null;
  beats: BoardBeat[];
}) {
  const router = useRouter();
  const [beats, setBeats] = useState(initialBeats);
  const [chosen, setChosen] = useState(templateId);
  const [cards, setCards] = useState<BeatCard[] | null>(null);
  const [popupTarget, setPopupTarget] = useState<BoxPopupTarget | null>(null);
  const [pending, startTransition] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => setBeats(initialBeats), [initialBeats]);

  const template = plotTemplateById(chosen);

  function choose(id: string) {
    setChosen(id);
    startTransition(async () => {
      await saveSheetAnswerAction("stories", storyId, PLOT_TEMPLATE_KEY, "Plot outline structure", id);
      router.refresh();
    });
  }

  function refresh() {
    router.refresh();
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const id = active.id as number;
    const beat = beats.find((b) => b.id === id);
    if (!beat) return;
    const nextStage = String(over.id) === UNPLACED ? null : String(over.id);
    if ((beat.stage ?? null) === nextStage) return;

    setBeats((prev) => prev.map((b) => (b.id === id ? { ...b, stage: nextStage } : b)));
    startTransition(async () => {
      const result = await updateBeatStageAction(id, nextStage);
      if (!result.ok) {
        toast.error(result.error);
        setBeats((prev) => prev.map((b) => (b.id === id ? { ...b, stage: beat.stage } : b)));
      } else {
        router.refresh();
      }
    });
  }

  function addBeat(stage: string, name: string) {
    startTransition(async () => {
      const nextOrder = beats.length ? Math.max(...beats.map((b) => (b as unknown as { order: number }).order ?? 0)) + 1 : 0;
      const result = await createBeatAction({ storyId, name, order: nextOrder, stage: stage || null });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  function suggest() {
    startTransition(async () => {
      const result = await generateBeatCardsAction(storyCode);
      if (result.ok) {
        if (!result.cards?.length) toast.info("No suggestions this time.");
        setCards(result.cards ?? []);
      } else {
        toast.error(result.error);
      }
    });
  }

  function pickCard(card: BeatCard) {
    startTransition(async () => {
      const nextOrder = beats.length ? Math.max(...beats.map((b) => (b as unknown as { order: number }).order ?? 0)) + 1 : 0;
      const result = await createBeatAction({ storyId, name: card.name, summary: card.summary, order: nextOrder });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setCards(null);
      router.refresh();
    });
  }

  if (!template) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Pick a structure for this story. You can switch later and nothing you wrote is lost.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {PLOT_TEMPLATES.map((t) => (
            <button key={t.id} type="button" onClick={() => choose(t.id)} className="rounded-md border p-3 text-left hover:bg-accent">
              <span className="block text-sm font-medium">{t.title}</span>
              <span className="block text-xs text-muted-foreground">{t.summary}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const unplaced = beats.filter((b) => !b.stage);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <select
          value={template.id}
          onChange={(e) => choose(e.target.value)}
          className="rounded-md border bg-background px-2 py-1 text-sm"
          aria-label="Plot outline structure"
        >
          {PLOT_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        <span className="text-xs text-muted-foreground">{template.summary}</span>
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={suggest} className="ml-auto">
          Suggest next beats
        </Button>
      </div>

      {cards && cards.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-3">
          {cards.map((card, i) => (
            <button key={i} type="button" disabled={pending} onClick={() => pickCard(card)} className="rounded-md border px-3 py-2 text-left text-sm hover:bg-accent">
              <p className="font-medium">{card.name}</p>
              <p className="mt-1 text-muted-foreground">{card.summary}</p>
            </button>
          ))}
        </div>
      )}

      <DndContext id={`beats-board-${storyCode}`} sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {unplaced.length > 0 && (
            <Column stage={UNPLACED} label="Unplaced" hint="Not yet on a stage." beats={unplaced} onOpen={(b) => setPopupTarget({ kind: "beat", code: b.code, name: b.name })} onChanged={refresh} onAdd={addBeat} />
          )}
          {template.stages.map((s) => (
            <Column
              key={s.name}
              stage={s.name}
              label={s.name}
              hint={s.hint}
              beats={beats.filter((b) => b.stage === s.name)}
              onOpen={(b) => setPopupTarget({ kind: "beat", code: b.code, name: b.name })}
              onChanged={refresh}
              onAdd={addBeat}
            />
          ))}
        </div>
      </DndContext>

      {popupTarget && <StoryBuilderBoxPopup target={popupTarget} onClose={() => setPopupTarget(null)} />}
    </div>
  );
}
