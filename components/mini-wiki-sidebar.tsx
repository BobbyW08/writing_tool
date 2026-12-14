"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Infobox } from "@/components/infobox";
import { SheetEditor } from "@/components/sheet-editor";
import { getMiniWikiAction, type MiniWikiData } from "@/lib/world/mini-wiki";
import { cn } from "@/lib/utils";
import type { NameEntry } from "@/lib/studio/name-actions";

// Phase 13 stage 2: a live, editable mini-wiki for whatever character/location Bobby is writing
// about, so he doesn't have to leave the writing screen to check or update a fact. Reuses the same
// Infobox/SheetEditor the entity detail page shows and saves through -- this is a second window
// onto the same record, not a copy of it.
export function MiniWikiSidebar({
  children,
  nameEntries,
  recentCodes,
}: {
  children: React.ReactNode;
  nameEntries: NameEntry[];
  recentCodes: string[];
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [data, setData] = useState<MiniWikiData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [widthPx, setWidthPx] = useState(360);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const onDragStart = useCallback((e: React.PointerEvent) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);
  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!dragging.current || !containerRef.current) return;
    const right = containerRef.current.getBoundingClientRect().right;
    const next = Math.min(640, Math.max(240, right - e.clientX));
    setWidthPx(next);
  }, []);
  const onDragEnd = useCallback(() => { dragging.current = false; }, []);

  const recentEntries = useMemo(
    () => recentCodes.map((c) => nameEntries.find((e) => e.code === c)).filter((e): e is NameEntry => Boolean(e)),
    [recentCodes, nameEntries]
  );

  async function loadCode(nextCode: string) {
    setCode(nextCode);
    setLoading(true);
    setError("");
    const result = await getMiniWikiAction(nextCode);
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? "Could not load that record.");
      setData(null);
      return;
    }
    setData(result.data);
  }

  if (!open) {
    return (
      <div className="flex h-full">
        {children}
        <div className="flex w-10 shrink-0 items-start justify-center border-l pt-3">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)} title="Open mini-wiki">
            Wiki
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex h-full">
      <div className="min-w-0 flex-1">
        {children}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        className="w-1.5 shrink-0 cursor-col-resize bg-border transition-colors hover:bg-ring"
      />
      <div className="flex shrink-0 flex-col overflow-y-auto border-l" style={{ width: widthPx }}>
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" role="combobox" className="flex-1 justify-between font-normal">
                <span className="truncate">{data ? `${data.code} ${data.name}` : "Pick an entity..."}</span>
                <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-0">
              <Command>
                <CommandInput placeholder="Search name or code..." />
                <CommandList>
                  <CommandEmpty>No matches.</CommandEmpty>
                  {recentEntries.length > 0 && (
                    <CommandGroup heading="Mentioned in this piece">
                      {recentEntries.map((e) => (
                        <CommandItem
                          key={e.code}
                          value={`${e.name} ${e.code}`}
                          onSelect={() => { loadCode(e.code); setPickerOpen(false); }}
                        >
                          <Check className={cn("mr-2 size-4", code === e.code ? "opacity-100" : "opacity-0")} />
                          {e.name} <span className="ml-1 text-xs text-muted-foreground">{e.code}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                  <CommandGroup heading="Everything">
                    {nameEntries.map((e) => (
                      <CommandItem
                        key={e.code}
                        value={`${e.name} ${e.code}`}
                        onSelect={() => { loadCode(e.code); setPickerOpen(false); }}
                      >
                        <Check className={cn("mr-2 size-4", code === e.code ? "opacity-100" : "opacity-0")} />
                        {e.name} <span className="ml-1 text-xs text-muted-foreground">{e.code}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)} aria-label="Close mini-wiki">
            <X className="size-3.5" />
          </Button>
        </div>

        <div className="flex-1 space-y-4 p-3">
          {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
          {!loading && error && <p className="text-xs text-destructive">{error}</p>}
          {!loading && !error && !data && (
            <p className="text-xs italic text-muted-foreground">
              Pick a character or location above to see and edit its sheet without leaving the page.
            </p>
          )}
          {!loading && data && (
            <>
              <Infobox
                collection={data.collection}
                docId={data.docId}
                image={data.image}
                fixedFields={data.fixedFields}
                infoboxDetails={data.infoboxDetails}
              />
              {data.summary && <p className="text-xs text-muted-foreground">{data.summary}</p>}
              {data.sheet && (
                <SheetEditor
                  collection={data.collection}
                  docId={data.docId}
                  sections={data.sheet.sections}
                  answers={data.answers}
                  labels={data.labels}
                  hiddenKeys={data.hiddenKeys}
                  customFields={data.customFields}
                  codeMap={data.codeMap}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
