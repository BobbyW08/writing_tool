"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StoryInterviewOverlay } from "@/components/story-interview-overlay";

// Phase 14 item 6: a direct entry point for Interview Mode on the Story detail page itself.
// Previously only reachable via Story Builder canvas -> double-click a box -> popup -> this
// button. Same overlay, same component, just a second way in.
export function StoryInterviewLauncher({ storyId, storyCode }: { storyId: number; storyCode: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        Interview Mode
      </Button>
      {open && (
        <StoryInterviewOverlay storyId={storyId} storyCode={storyCode} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
