"use client";

import { activateEntryTab } from "@/components/entry-tabs";

// Used by quick facts whose real value is a relationship (e.g. Birthplace) -- rather than a
// static value, the fact links to where it's actually set (item 4, Phase 14).
export function JumpToTabButton({ tabId, children }: { tabId: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => activateEntryTab(tabId)}
      className="underline decoration-dotted hover:text-foreground"
    >
      {children}
    </button>
  );
}
