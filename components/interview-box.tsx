"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateInterviewProposalsAction } from "@/lib/ai/actions";
import type { SheetSection } from "@/lib/sheets/templates";

// Step EN5: a free-write box that turns into proposals against the record's own sheet questions,
// reusing the same accept/reject queue as every other AI suggestion (hard rule 1) -- the resulting
// cards show up in AiAssistBar's own list, not here.
export function InterviewBox({
  code,
  sections,
  onProposed,
  autoOpen,
}: {
  code: string;
  sections: SheetSection[];
  onProposed: () => void;
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(autoOpen));
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const [uncovered, setUncovered] = useState<string[]>([]);
  const [followUp, setFollowUp] = useState<Record<string, string>>({});

  function run(combinedText: string) {
    startTransition(async () => {
      const result = await generateInterviewProposalsAction(code, combinedText, sections);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setUncovered((result.uncoveredSections ?? []).filter(Boolean));
      toast.success(result.created ? `${result.created} suggestion(s) added to review.` : "Nothing concrete to propose from that.");
      onProposed();
    });
  }

  function submitFollowUp() {
    const extra = Object.entries(followUp)
      .filter(([, v]) => v.trim())
      .map(([section, v]) => `${section}: ${v.trim()}`)
      .join("\n");
    if (!extra) return;
    run(extra);
    setFollowUp({});
  }

  if (!open) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        Interview me about this
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-xs text-muted-foreground">
        Tell me about them in your own words. I&apos;ll turn what you write into suggestions for the sheet below --
        nothing is added until you accept each one.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="Tell me about them..."
        className="w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm"
      />
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" disabled={pending || !text.trim()} onClick={() => run(text)}>
          {pending ? "Thinking..." : "Get suggestions"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Close
        </Button>
      </div>

      {uncovered.length > 0 && (
        <div className="space-y-2 border-t pt-2">
          <p className="text-xs font-semibold text-muted-foreground">A few things your write-up didn&apos;t touch on:</p>
          {uncovered.map((section) => (
            <div key={section} className="space-y-1">
              <label className="text-xs font-medium">{section}</label>
              <textarea
                value={followUp[section] ?? ""}
                onChange={(e) => setFollowUp((f) => ({ ...f, [section]: e.target.value }))}
                rows={2}
                className="w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm"
              />
            </div>
          ))}
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={submitFollowUp}>
            Get suggestions from these too
          </Button>
        </div>
      )}
    </div>
  );
}
