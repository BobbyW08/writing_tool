import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { movedTo } from "@/lib/codes-history";
import { getEventByCode, getEventBySlug, getRelationshipsByCode, buildCodeMap, isUnk, getLocationRef, getEventPins } from "@/lib/world/queries";
import { getAllArcs, getAllThemesWithInverse, getEventArcs, getEventThemes } from "@/lib/arcs/queries";
import { setEventArcAction, removeEventArcAction, setEventThemeAction, removeEventThemeAction } from "@/lib/arcs/actions";
import { CodeText } from "@/components/code-text";
import { EditableField } from "@/components/editable-field";
import { RelationshipEditor } from "@/components/relationship-editor";
import { RecordActions } from "@/components/record-actions";
import { WhatLinksHere } from "@/components/what-links-here";
import { RelationshipView } from "@/components/relationship-view";
import { EventPinsEditor, type EventPinRef } from "@/components/event-pins-editor";
import { LinkedPicker } from "@/components/linked-picker";
import { nodeKindFor } from "@/lib/nodeKinds";
import { AiAssistBar } from "@/components/ai-assist-bar";

const CODE_RE = /^E\d{1,6}$/i;

type EventDoc = {
  id: number;
  code: string;
  name: string;
  slug?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  yearLabel?: string | null;
  locationId?: number | null;
  details?: { label: string; value?: string | null }[] | null;
  tagIds?: number[] | null;
  reviewNote?: string | null;
  gapPrompt?: string | null;
  parentId?: number | null;
  parent?: { id: number; code: string; name: string } | null;
  whatHappened?: string | null;
  whyItHappened?: string | null;
  whatItCaused?: string | null;
  whatWasLearned?: string | null;
  body?: string | null;
  status?: string | null;
  eventType?: string | null;
  importance?: string | null;
  lane?: number | null;
  scope?: string | null;
  updatedAt: Date | string;
};

type RelRow = {
  id: number;
  code: string;
  fromCollection: string;
  fromCode: string;
  toCollection: string;
  toCode: string;
  type?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  offsetYears?: number | null;
  notes?: string | null;
};

const EVENT_TYPE_OPTIONS = [
  { label: "Celestial", value: "celestial" },
  { label: "Political", value: "political" },
  { label: "Battle", value: "battle" },
  { label: "Discovery", value: "discovery" },
  { label: "Death", value: "death" },
  { label: "Birth", value: "birth" },
  { label: "Journey", value: "journey" },
  { label: "Other", value: "other" },
];

const IMPORTANCE_OPTIONS = [
  { label: "Minor", value: "minor" },
  { label: "Normal", value: "normal" },
  { label: "Important", value: "important" },
];

const SCOPE_OPTIONS = [
  { label: "Large", value: "large" },
  { label: "Small", value: "small" },
];

const ROLE_OPTIONS = [
  { label: "Setup", value: "setup" },
  { label: "Pressure", value: "pressure" },
  { label: "Choice", value: "choice" },
  { label: "Cost", value: "cost" },
  { label: "Echo", value: "echo" },
  { label: "Turn", value: "turn" },
];

const POLARITY_OPTIONS = [
  { label: "Expresses", value: "expresses" },
  { label: "Inverts", value: "inverts" },
  { label: "Unresolved", value: "unresolved" },
];

export default async function EventReadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const event = CODE_RE.test(slug.toUpperCase())
    ? await getEventByCode(slug)
    : await getEventBySlug(slug);
  if (!event) {
    const moved = CODE_RE.test(slug.toUpperCase()) ? await movedTo(slug) : null;
    if (moved) redirect(moved);
    notFound();
  }

  const doc = event as unknown as EventDoc;
  const code = doc.code ?? "";

  const rels = code ? await getRelationshipsByCode(code) : { from: [], to: [] };
  const pins = await getEventPins(doc.id);
  const [eventArcs, eventThemes, allArcs, allThemes] = await Promise.all([
    getEventArcs(doc.id), getEventThemes(doc.id), getAllArcs(), getAllThemesWithInverse(),
  ]);

  const allTexts = [doc.whatHappened, doc.whyItHappened, doc.whatItCaused, doc.whatWasLearned];
  const codeMap = await buildCodeMap(allTexts);
  const locationRef = await getLocationRef(doc.locationId);

  const unkTagged = isUnk(doc.tagIds ?? null);
  const parent = doc.parent ?? null;

  function yearText() {
    if (doc.yearLabel) return doc.yearLabel;
    if (doc.startYear != null && doc.endYear != null) return `Year ${doc.startYear} to ${doc.endYear}`;
    if (doc.startYear != null) return `Year ${doc.startYear}`;
    return null;
  }

  type RelEditorEntry = { id: number; code: string; collection: string; name: string; type: string; direction: "from" | "to"; startYear: number | null; endYear: number | null; offsetYears: number | null; notes: string | null };
  const relEntries: RelEditorEntry[] = [];
  for (const r of rels.from as RelRow[]) {
    relEntries.push({ id: r.id, code: r.toCode, collection: r.toCollection, name: r.toCode, type: r.type ?? "", direction: "from", startYear: r.startYear ?? null, endYear: r.endYear ?? null, offsetYears: r.offsetYears ?? null, notes: r.notes ?? null });
  }
  for (const r of rels.to as RelRow[]) {
    relEntries.push({ id: r.id, code: r.fromCode, collection: r.fromCollection, name: r.fromCode, type: r.type ?? "", direction: "to", startYear: r.startYear ?? null, endYear: r.endYear ?? null, offsetYears: r.offsetYears ?? null, notes: r.notes ?? null });
  }

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/events" className="hover:underline">Events</Link>
          {parent && (
            <>
              <span>/</span>
              <Link href={`/events/${parent.code}`} className="hover:underline">{parent.name}</Link>
            </>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-start gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">
                <EditableField collection="events" docId={doc.id} fieldName="name" value={doc.name} kind="text" className="text-2xl font-semibold" />
              </h1>
              {unkTagged && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold uppercase text-amber-800 dark:bg-amber-900/40 dark:text-amber-400">
                  UNK
                </span>
              )}
            </div>
            {yearText() && <p className="text-sm text-muted-foreground">{yearText()}</p>}
            {code && <p className="font-mono text-xs text-muted-foreground">{code}</p>}
          </div>
          <RecordActions collection="events" id={doc.id} code={code} name={doc.name} status={doc.status} />
        </div>
      </div>

      <AiAssistBar
        collection="events"
        code={code}
        docId={doc.id}
        currentDetails={(doc.details ?? []).map(d => ({ label: d.label, value: d.value ?? "" }))}
      />

      {unkTagged && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-700 dark:bg-amber-950/30">
          <span className="font-semibold">Check this: </span>
          <EditableField collection="events" docId={doc.id} fieldName="reviewNote" value={doc.reviewNote} kind="textarea" placeholder="Add review note" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Year</p>
          <EditableField collection="events" docId={doc.id} fieldName="startYear" value={doc.startYear} kind="number" placeholder="Click to set" />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">End year</p>
          <EditableField collection="events" docId={doc.id} fieldName="endYear" value={doc.endYear} kind="number" placeholder="Click to set" />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Year label</p>
          <EditableField collection="events" docId={doc.id} fieldName="yearLabel" value={doc.yearLabel} kind="text" placeholder="Click to set" />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Location</p>
          {locationRef ? (
            <Link href={`/locations/${locationRef.code}`} className="font-medium underline decoration-muted-foreground/50 underline-offset-2 hover:decoration-foreground">
              {locationRef.name}
            </Link>
          ) : (
            <span className="text-muted-foreground italic">None</span>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Event type</p>
          <EditableField collection="events" docId={doc.id} fieldName="eventType" value={doc.eventType} kind="select" options={EVENT_TYPE_OPTIONS} placeholder="Click to set" />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Importance</p>
          <EditableField collection="events" docId={doc.id} fieldName="importance" value={doc.importance} kind="select" options={IMPORTANCE_OPTIONS} />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Timeline lane</p>
          <EditableField collection="events" docId={doc.id} fieldName="lane" value={doc.lane} kind="number" placeholder="0" />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Scope</p>
          <EditableField collection="events" docId={doc.id} fieldName="scope" value={doc.scope} kind="select" options={SCOPE_OPTIONS} placeholder="Click to set" />
        </div>
      </div>

      <LinkedPicker
        title="Arcs"
        current={eventArcs.map(a => ({ id: a.id, code: a.code, name: a.name, tag: a.role }))}
        options={allArcs.map(a => ({ id: a.id, code: a.code, name: a.name }))}
        tagOptions={ROLE_OPTIONS}
        tagLabel="Role"
        hrefBase="/arcs/"
        onAdd={setEventArcAction.bind(null, doc.id)}
        onRemove={removeEventArcAction.bind(null, doc.id)}
      />

      <LinkedPicker
        title="Themes"
        current={eventThemes.map(t => ({ id: t.id, code: t.code, name: t.name, tag: t.polarity }))}
        options={allThemes.map(t => ({ id: t.id, code: t.code, name: t.name }))}
        tagOptions={POLARITY_OPTIONS}
        tagLabel="Polarity"
        hrefBase="/themes#"
        onAdd={setEventThemeAction.bind(null, doc.id)}
        onRemove={removeEventThemeAction.bind(null, doc.id)}
      />

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Still to decide</p>
        <EditableField collection="events" docId={doc.id} fieldName="gapPrompt" value={doc.gapPrompt} kind="textarea" placeholder="What still needs deciding?" className="text-sm" />
      </div>

      {[
        { label: "What happened", field: "whatHappened", value: doc.whatHappened },
        { label: "Why it happened", field: "whyItHappened", value: doc.whyItHappened },
        { label: "What it caused", field: "whatItCaused", value: doc.whatItCaused },
        { label: "What was learned", field: "whatWasLearned", value: doc.whatWasLearned },
      ].map(({ label, field, value }) => (
        <div key={field}>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
          <div className="mt-1 text-sm">
            <EditableField
              collection="events"
              docId={doc.id}
              fieldName={field}
              value={value}
              kind="textarea"
              placeholder="Click to add"
              className="w-full"
              renderValue={value ? <CodeText text={value} codeMap={codeMap} /> : undefined}
            />
          </div>
        </div>
      ))}

      {doc.body && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scene notes</p>
          <pre className="mt-1 whitespace-pre-wrap rounded-md border p-3 text-sm font-sans leading-relaxed">
            {doc.body}
          </pre>
        </div>
      )}

      <EventPinsEditor eventId={doc.id} pins={pins as EventPinRef[]} />

      <RelationshipEditor myCode={code} initial={relEntries} />

      <RelationshipView code={code} name={doc.name} color={nodeKindFor("events").color} icon={nodeKindFor("events").icon} />

      <WhatLinksHere code={code} />
    </div>
  );
}
