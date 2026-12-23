"use client";

import { useEffect, useState } from "react";
import { AiProposalCard } from "@/components/ai-proposal-card";
import { listProposalsForCodeAction } from "@/lib/ai/actions";
import type { ProposedValue } from "@/lib/ai/types";
import type { PendingProposal } from "@/lib/ai/proposals";

// Phase 13 Stage 7: the AI half of "AI proposes role-tags in the sidebar after a save; can also
// be built by hand" -- the hand-built half is the role picker already on each event's edit view
// (AR4). A small scoped sidebar rather than reusing the generic AiSidebar (components/ai-sidebar.tsx):
// that component is wired to a single record's own detail/field proposals and the interview
// system, neither of which applies here -- this only ever shows this arc's own `arc_role`
// proposals. 2026-12-22: the standalone "Suggest roles" trigger was cut (folding into a future
// consolidated continuity pass instead); this now only displays proposals made some other way.
export function ArcRoleSidebar({ arcCode }: { arcCode: string }) {
  const [proposals, setProposals] = useState<PendingProposal[] | null>(null);

  function refresh() {
    listProposalsForCodeAction(arcCode).then((result) => {
      if (result.ok && result.proposals) {
        setProposals(result.proposals.filter((p) => p.kind === "arc_role"));
      }
    });
  }

  useEffect(refresh, [arcCode]);

  if (!proposals || proposals.length === 0) return null;

  return (
    <div className="space-y-2 rounded-md border bg-card p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">AI: role tags</p>
      <ul className="space-y-2">
        {proposals.map((p) => (
          <AiProposalCard
            key={p.id}
            id={p.id}
            targetCollection={p.targetCollection}
            targetCode={p.targetCode}
            model={p.model}
            proposedValue={p.proposedValue as ProposedValue}
            contextCodes={p.contextCodes}
            onResolved={refresh}
          />
        ))}
      </ul>
    </div>
  );
}
