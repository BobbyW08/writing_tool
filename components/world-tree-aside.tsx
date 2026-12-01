"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { WorldTree } from "@/components/world-tree";

// The World Tree now lives in the main left sidebar, under the main nav (moved 2026-12-01 --
// previously its own bordered column next to the nav). It still hides on the Story Builder
// flow (boards 1, 3, 4, 5, 6 of the approved wireframes): that canvas needs the full width and
// is drawn as nav + content only, with no tree.
export function WorldTreeAside({ nodes }: { nodes: ComponentProps<typeof WorldTree>["nodes"] }) {
  const pathname = usePathname();
  if (pathname.startsWith("/story-builder")) return null;

  return (
    <div className="mt-2 flex min-h-0 flex-1 flex-col border-t pt-2">
      <WorldTree nodes={nodes} />
    </div>
  );
}
