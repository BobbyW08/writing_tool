"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getInterviewTurnAction, answerInterviewTurnAction } from "@/lib/story-builder/interview-actions";
import type { InterviewTurn, InterviewTurnMode } from "@/lib/ai/story-interview";

// Phase 13 Stage 3: replaces the box popup's StoryAiPanel (review writing/facts moved to the
// existing /story-builder/[code]/review workspace; what happens next, what if it went wrong, ask
// anything and the six helper chips are all absorbed into this one question-at-a-time loop). One
// AI-written question at a time, free answer or pick one of 3 AI-suggested answers, each accepted
// answer becomes a beat on the story (lib/story-builder/interview-actions.ts), never prose (hard
// rule 1). "What if..." is a second question mode Bobby can reach for any time, rather than a
// separate chip.
export function StoryInterviewOverlay({
  storyId, storyCode, onClose,
}: { storyId: number; storyCode: string; onClose: () => void }) {
  const [turn, setTurn] = useState<InterviewTurn | null>(null);
  const [answer, setAnswer] = useState("");
  // True only right after clicking a suggestion, unedited -- tells the save action whether to leave
  // a review note flagging the beat as AI-suggested (hard rule 4), matching the old "what if it
  // went wrong" cards' tagging. Typing over or editing a suggestion counts as Bobby's own words,
  // same as free-typing.
  const [pickedSuggestion, setPickedSuggestion] = useState(false);
  const [asked, setAsked] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function fetchTurn(mode: InterviewTurnMode, askedSoFar: string[]) {
    setError(null);
    startTransition(async () => {
      const result = await getInterviewTurnAction(storyCode, mode, askedSoFar);
      if (!result.ok || !result.turn) {
        setError(result.error ?? "Could not get a question.");
        return;
      }
      setTurn(result.turn);
      setAnswer("");
    });
  }

  // First question loads as soon as the overlay opens.
  useEffect(() => {
    fetchTurn("followup", []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function saveAnswer() {
    if (!turn || !answer.trim()) return;
    const question = turn.question;
    startTransition(async () => {
      const result = await answerInterviewTurnAction(storyId, storyCode, question, answer, pickedSuggestion);
      if (!result.ok) {
        toast.error(result.error ?? "Could not save that answer.");
        return;
      }
      toast.success("Added as a new beat on this story.");
      const nextAsked = [...asked, question];
      setAsked(nextAsked);
      setTurn(null);
      fetchTurn("followup", nextAsked);
    });
  }

  function skip() {
    if (!turn) return;
    const nextAsked = [...asked, turn.question];
    setAsked(nextAsked);
    setTurn(null);
    fetchTurn("followup", nextAsked);
  }

  function askWhatIf() {
    const nextAsked = turn ? [...asked, turn.question] : asked;
    setAsked(nextAsked);
    setTurn(null);
    fetchTurn("whatif", nextAsked);
  }

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-white">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-sm font-semibold">Interview Mode</span>
        <button type="button" onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground">
          Close
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-2xl space-y-4">
          {pending && !turn && <p className="text-sm text-muted-foreground">Thinking of a question&hellip;</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}

          {turn && (
            <>
              <p className="text-base font-medium">{turn.question}</p>

              <div className="grid gap-2">
                {turn.suggestedAnswers.map((suggestion, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={pending}
                    onClick={() => { setAnswer(suggestion); setPickedSuggestion(true); }}
                    className="rounded-md border px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              <textarea
                value={answer}
                onChange={(e) => { setAnswer(e.target.value); setPickedSuggestion(false); }}
                placeholder="Pick a suggestion above, or type your own answer&hellip;"
                rows={4}
                className="w-full rounded-md border p-3 text-sm leading-relaxed"
              />

              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={pending || !answer.trim()} onClick={saveAnswer}>
                  Save as a beat
                </Button>
                <Button type="button" variant="outline" disabled={pending} onClick={skip}>
                  Skip this question
                </Button>
                <Button type="button" variant="outline" disabled={pending} onClick={askWhatIf}>
                  What if&hellip;
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
