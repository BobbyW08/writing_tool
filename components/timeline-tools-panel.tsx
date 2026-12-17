"use client";

import { useState, type ReactNode } from "react";

// Phase 14 item 8: Bobby confirmed keep Era Manager, Convergence and Gaps -- just not as the
// default view. The story-lanes TimelineView is what shows by default; these three tools now live
// behind a collapsed "Timeline tools" section instead of always being stacked on the page.
export function TimelineToolsPanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-md border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium hover:bg-accent"
      >
        <span>Timeline tools (Eras, Convergence, Gaps)</span>
        <span className="text-xs text-muted-foreground">{open ? "Hide" : "Show"}</span>
      </button>
      {open && <div className="space-y-6 border-t p-3">{children}</div>}
    </div>
  );
}
