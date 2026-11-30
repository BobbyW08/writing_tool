"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { NewEntityForm } from "@/components/new-entity-form";
import { createEntityAction } from "@/lib/world/actions";
import type { FieldDef } from "@/lib/world/fields";
import type { ArchetypeOption } from "@/lib/sheets/templates";

// Step EN6: "+ Add" asks what it is before how to fill it in. Step 1 takes a name and, when the
// collection has one, its archetype/kind. Step 2 offers Interview (create the stub now, then talk
// it through) or Manual (today's full form, unchanged) -- either way the record is real the
// moment it exists, never only after a batch of AI answers lands (hard rule 1).
export function EntityCreateFlow({
  collection,
  fields,
  redirectBase,
  archetypeField,
  archetypeOptions,
  hasSheet,
}: {
  collection: string;
  fields: FieldDef[];
  redirectBase: string;
  archetypeField?: string;
  archetypeOptions?: ArchetypeOption[];
  hasSheet: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"kind" | "choose" | "manual">("kind");
  const [name, setName] = useState("");
  const [archetype, setArchetype] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  if (step === "manual") {
    const initialValues: Record<string, unknown> = { name };
    if (archetypeField && archetype) initialValues[archetypeField] = archetype;
    return <NewEntityForm collection={collection} fields={fields} redirectBase={redirectBase} initialValues={initialValues} />;
  }

  if (step === "choose") {
    const startInterview = async () => {
      setCreating(true);
      setError("");
      const data: Record<string, unknown> = { name };
      if (archetypeField && archetype) data[archetypeField] = archetype;
      const result = await createEntityAction(collection, data);
      if (result.error || !result.code) {
        setError(result.error ?? "Could not create that record.");
        setCreating(false);
        return;
      }
      router.push(`${redirectBase}/${result.code}?interview=1`);
    };

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">How do you want to fill {name || "it"} in?</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={startInterview}
            disabled={creating}
            className="max-w-xs flex-1 rounded border p-4 text-left hover:bg-accent disabled:opacity-50"
          >
            <div className="font-semibold">Interview me</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Tell me about {name || "it"} in your own words, and I&apos;ll suggest answers to the sheet&apos;s
              questions for you to accept one at a time.
            </p>
          </button>
          <button
            type="button"
            onClick={() => setStep("manual")}
            disabled={creating}
            className="max-w-xs flex-1 rounded border p-4 text-left hover:bg-accent disabled:opacity-50"
          >
            <div className="font-semibold">Fill it in myself</div>
            <p className="mt-1 text-xs text-muted-foreground">Go straight to the full form.</p>
          </button>
        </div>
        {creating && <p className="text-xs text-muted-foreground">Creating...</p>}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button type="button" onClick={() => setStep("kind")} className="text-xs text-muted-foreground hover:underline">
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <label className="text-sm font-semibold">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          className="rounded border bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>
      {archetypeField && archetypeOptions && archetypeOptions.length > 0 && (
        <div className="flex flex-col gap-1">
          <label className="text-sm font-semibold">Archetype</label>
          <select
            value={archetype}
            onChange={(e) => setArchetype(e.target.value)}
            className="rounded border bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">-- decide later --</option>
            {archetypeOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      )}
      <button
        type="button"
        disabled={!name.trim()}
        onClick={() => setStep(hasSheet ? "choose" : "manual")}
        className="rounded bg-foreground px-4 py-2 text-sm text-background hover:opacity-80 disabled:opacity-50"
      >
        Next
      </button>
    </div>
  );
}
