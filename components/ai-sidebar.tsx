"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AiProposalCard } from "@/components/ai-proposal-card";
import { PromptsMenu } from "@/components/prompts-menu";
import { InterviewBox } from "@/components/interview-box";
import {
  generateProposalsAction,
  listProposalsForCodeAction,
  getInterviewFollowupsAction,
  answerInterviewFollowupAction,
} from "@/lib/ai/actions";
import type { ProposedValue } from "@/lib/ai/types";
import type { PendingProposal } from "@/lib/ai/proposals";
import type { SheetSection } from "@/lib/sheets/templates";

type Followup = { section: string; question: string };

// Phase 13 stage 1c: the persistent right-hand AI rail every record page uses, replacing the old
// inline tray (components/ai-assist-bar.tsx). Same accept/reject queue underneath (hard rule 1) --
// this only changes where it's shown. `interviewGaps` (sheet section titles the interview free-write
// didn't touch) turns on the follow-up-questions panel for a record just created via Interview mode.
// `sheetSections`/`autoOpenInterview` carry the EN5 free-write box (InterviewBox) over from the old
// inline tray, for the "Interview me" entry point from EntityCreateFlow (?interview=1).
export function AiSidebar({
  collection,
  code,
  docId,
  currentDetails,
  sheetSections,
  interviewGaps,
  autoOpenInterview,
}: {
  collection: string;
  code: string;
  docId: number;
  currentDetails: { label: string; value: string }[];
  sheetSections?: SheetSection[];
  interviewGaps?: string[];
  autoOpenInterview?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [proposals, setProposals] = useState<PendingProposal[] | null>(null);
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [gaps, setGaps] = useState<string[]>(interviewGaps ?? []);
  const [followups, setFollowups] = useState<Followup[] | null>(null);
  const [followupsLoading, setFollowupsLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [answering, setAnswering] = useState<string | null>(null);

  // A plain database read, not a model call, so loading it on mount is fine under the "keep AI
  // calls few" limit: it only shows what was already generated, never triggers a new call.
  useEffect(() => {
    if (!code) return;
    listProposalsForCodeAction(code).then((result) => {
      if (result.ok && result.proposals) setProposals(result.proposals);
    });
  }, [code]);

  const askAi = () =>
    startTransition(async () => {
      const result = await generateProposalsAction(code);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const refreshed = await listProposalsForCodeAction(code);
      if (refreshed.ok && refreshed.proposals) setProposals(refreshed.proposals);
      toast.success(result.created ? `${result.created} suggestion(s) added.` : "No suggestions this time.");
    });

  function removeProposal(id: number) {
    setProposals((prev) => (prev ? prev.filter((p) => p.id !== id) : prev));
  }

  function refreshProposals() {
    listProposalsForCodeAction(code).then((result) => {
      if (result.ok && result.proposals) setProposals(result.proposals);
    });
  }

  async function loadFollowups() {
    setFollowupsLoading(true);
    const result = await getInterviewFollowupsAction(code, gaps);
    setFollowupsLoading(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setFollowups(result.questions ?? []);
  }

  async function submitFollowup(f: Followup) {
    const answer = (answers[f.section] ?? "").trim();
    if (!answer) return;
    setAnswering(f.section);
    const result = await answerInterviewFollowupAction(code, f.section, f.question, answer);
    setAnswering(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setFollowups((prev) => (prev ? prev.filter((q) => q.section !== f.section) : prev));
    setGaps((prev) => prev.filter((id) => id !== f.section));
    const refreshed = await listProposalsForCodeAction(code);
    if (refreshed.ok && refreshed.proposals) setProposals(refreshed.proposals);
    toast.success(result.created ? `${result.created} suggestion(s) added.` : "No suggestions from that answer.");
  }

  return (
    <div className="space-y-3 rounded-md border bg-card p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">AI suggestions</p>
      <p className="text-xs text-muted-foreground">
        Drafted from your interview answers. Nothing saves until you accept it.
      </p>

      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={askAi}>
          {pending ? "Generating..." : "↻ Generate more"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setPromptsOpen(true)}>
          Prompts
        </Button>
      </div>

      {sheetSections && (
        <InterviewBox code={code} sections={sheetSections} onProposed={refreshProposals} autoOpen={autoOpenInterview} />
      )}

      {gaps.length > 0 && (
        <div className="space-y-2 rounded-md border border-dashed p-2">
          <p className="text-xs text-muted-foreground">
            The interview free-write didn&rsquo;t touch {gaps.length} section{gaps.length === 1 ? "" : "s"} of the sheet.
          </p>
          {followups === null ? (
            <Button type="button" size="sm" variant="outline" disabled={followupsLoading} onClick={loadFollowups}>
              {followupsLoading ? "Asking..." : "Get follow-up questions"}
            </Button>
          ) : followups.length === 0 ? (
            <p className="text-xs italic text-muted-foreground">No follow-up questions right now.</p>
          ) : (
            <ul className="space-y-3">
              {followups.map((f) => (
                <li key={f.section} className="space-y-1">
                  <p className="text-sm">{f.question}</p>
                  <textarea
                    rows={2}
                    value={answers[f.section] ?? ""}
                    onChange={(e) => setAnswers((a) => ({ ...a, [f.section]: e.target.value }))}
                    className="w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={answering === f.section || !(answers[f.section] ?? "").trim()}
                    onClick={() => submitFollowup(f)}
                  >
                    {answering === f.section ? "Drafting..." : "Answer"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {proposals && proposals.length > 0 && (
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
              onResolved={() => removeProposal(p.id)}
            />
          ))}
        </ul>
      )}

      {proposals && proposals.length === 0 && gaps.length === 0 && (
        <p className="text-xs italic text-muted-foreground">No pending suggestions.</p>
      )}

      <PromptsMenu
        open={promptsOpen}
        onOpenChange={setPromptsOpen}
        collection={collection}
        code={code}
        docId={docId}
        currentDetails={currentDetails}
      />
    </div>
  );
}
