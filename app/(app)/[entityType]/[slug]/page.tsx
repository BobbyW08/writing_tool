import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { movedTo } from "@/lib/codes-history";
import { getEntryByCode, getEntryBySlug, getSubItems, getRelationshipsByCode, getEventsInvolving, getErasList, buildCodeMap, isUnk, getMapsForLocation, getMapByCode } from "@/lib/world/queries";
import { getMotifEvents } from "@/lib/arcs/queries";
import { EntryTimelineTab, type EntryTimelineItem, type EntryTimelineEra } from "@/components/entry-timeline-tab";
import { MapCanvas, type MapData } from "@/components/map-canvas";
import { StatusBadge } from "@/components/status-badge";
import { CodeText } from "@/components/code-text";
import { RELATIONSHIP_TYPES } from "@/lib/relationshipTypes";
import { EditableField } from "@/components/editable-field";
import { DetailsEditor } from "@/components/details-editor";
import { SheetEditor } from "@/components/sheet-editor";
import { getEntitySheet, ARCHETYPE_OPTIONS, ARCHETYPE_FIELD_NAME } from "@/lib/sheets/templates";
import { nonSheetRows, sheetAnswers, sheetLabels, hiddenSheetKeys, customSheetFields } from "@/lib/sheets/answers";
import { RelationshipEditor } from "@/components/relationship-editor";
import { RecordActions } from "@/components/record-actions";
import { COLLECTION_FIELDS } from "@/lib/world/fields";
import { Infobox } from "@/components/infobox";
import { INFOBOX_FIELDS } from "@/lib/infobox";
import { WhatLinksHere } from "@/components/what-links-here";
import { RelationshipView } from "@/components/relationship-view";
import { nodeKindFor } from "@/lib/nodeKinds";
import { AiSidebar } from "@/components/ai-sidebar";
import { EntryTabs } from "@/components/entry-tabs";

const CONNECTION_SOURCES = ["relationship", "field", "parent", "pin"];

const WORLD_COLLECTIONS: Record<string, string> = {
  characters: "Characters",
  locations: "Locations",
  items: "Items",
  cultures: "Cultures",
  factions: "Factions",
  races: "Races",
  languages: "Languages",
  lore: "Lore",
};

const CODE_RE = /^[CLEIFURGK]\d{1,6}$/i;

type ResolvedTag = { id: number; code: string; name: string };
type EntryDoc = {
  id: number;
  code: string;
  name: string;
  slug?: string | null;
  aliases?: unknown[] | null;
  summary?: string | null;
  status?: string | null;
  gapPrompt?: string | null;
  details?: { label: string; value?: string | null; inInfobox?: boolean | null; id?: string | null }[] | null;
  category?: string | null;
  role?: string | null;
  kind?: string | null;
  itemType?: string | null;
  body?: string | null;
  tagIds?: number[] | null;
  tags?: ResolvedTag[] | null;
  reviewNote?: string | null;
  parentId?: number | null;
  parent?: { id: number; code: string; name: string } | null;
  imageId?: number | null;
  image?: { id: number; url?: string | null; alt?: string | null; filename?: string | null } | null;
  updatedAt: Date | string;
};

type RelRow = {
  id: number;
  code: string;
  fromCollection: string;
  fromId: number;
  fromCode: string;
  toCollection: string;
  toId: number;
  toCode: string;
  type?: string | null;
  title?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  offsetYears?: number | null;
  notes?: string | null;
};

export default async function EntityReadPage({
  params,
  searchParams,
}: {
  params: Promise<{ entityType: string; slug: string }>;
  searchParams?: Promise<{ interview?: string; interviewGaps?: string }>;
}) {
  const { entityType, slug } = await params;
  const { interview, interviewGaps } = (await searchParams) ?? {};
  const autoOpenInterview = interview === "1";
  const label = WORLD_COLLECTIONS[entityType];
  if (!label) notFound();

  const entry = CODE_RE.test(slug.toUpperCase())
    ? await getEntryByCode(entityType, slug)
    : await getEntryBySlug(entityType, slug);
  if (!entry) {
    const moved = CODE_RE.test(slug.toUpperCase()) ? await movedTo(slug) : null;
    if (moved) redirect(moved);
    notFound();
  }

  const doc = entry as unknown as EntryDoc;
  const code = doc.code ?? "";

  const [subItems, rels, linkedEvents, locationMaps, { docs: eraDocs }] = await Promise.all([
    getSubItems(entityType, doc.id),
    code ? getRelationshipsByCode(code) : Promise.resolve({ from: [], to: [] }),
    getEventsInvolving(entityType, doc.id),
    entityType === "locations" ? getMapsForLocation(doc.id) : Promise.resolve([]),
    getErasList(),
  ]);
  const firstLocationMap = locationMaps[0] ? await getMapByCode(locationMaps[0].code) : null;
  const isMotif = entityType === "lore" && doc.category === "motif";
  const motifEvents = isMotif ? await getMotifEvents(doc.id) : [];

  const answers = sheetAnswers(doc.details);
  // The archetype/kind value lives on a different column per collection (Phase 11, EN1) -- this is
  // the one that picks which sheet variant renders.
  const archetypeValue = (ARCHETYPE_FIELD_NAME[entityType] ? (doc as Record<string, unknown>)[ARCHETYPE_FIELD_NAME[entityType]] : null) as string | null;
  const sheet = getEntitySheet(entityType, archetypeValue);
  const sheetLabelsMap = sheetLabels(doc.details);
  const hiddenKeys = hiddenSheetKeys(doc.details);
  const customFields = customSheetFields(doc.details);
  const archetypeLabel = ARCHETYPE_OPTIONS[entityType]?.find(o => o.value === archetypeValue)?.label ?? null;
  const gaps = (interviewGaps ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const allTexts = [doc.summary, doc.gapPrompt, ...(doc.details?.map(d => d.value) ?? [])];
  const codeMap = await buildCodeMap(allTexts);
  const unkTagged = isUnk(doc.tagIds ?? null);
  const parentEntry = doc.parent ?? null;

  const collFields = (COLLECTION_FIELDS[entityType] ?? []).filter(
    f => !["name", "summary", "status", "gapPrompt", "parent"].includes(f.name)
  );

  type RelEditorEntry = { id: number; code: string; collection: string; name: string; type: string; direction: "from" | "to"; startYear: number | null; endYear: number | null; offsetYears: number | null; notes: string | null };
  const relEntries: RelEditorEntry[] = [];
  for (const r of rels.from as RelRow[]) {
    relEntries.push({
      id: r.id,
      code: r.toCode,
      collection: r.toCollection,
      name: r.toCode,
      type: r.type ?? "",
      direction: "from",
      startYear: r.startYear ?? null,
      endYear: r.endYear ?? null,
      offsetYears: r.offsetYears ?? null,
      notes: r.notes ?? null,
    });
  }
  for (const r of rels.to as RelRow[]) {
    relEntries.push({
      id: r.id,
      code: r.fromCode,
      collection: r.fromCollection,
      name: r.fromCode,
      type: r.type ?? "",
      direction: "to",
      startYear: r.startYear ?? null,
      endYear: r.endYear ?? null,
      offsetYears: r.offsetYears ?? null,
      notes: r.notes ?? null,
    });
  }

  const PLACE_HISTORY_TYPES = ["born_in", "lives_in", "visited", "rules"];
  const placeEntries = entityType === "characters"
    ? relEntries
        .filter(r => r.direction === "from" && r.collection === "locations" && PLACE_HISTORY_TYPES.includes(r.type))
        .sort((a, b) => (a.startYear ?? -Infinity) - (b.startYear ?? -Infinity))
    : [];
  const placeCodeMap = placeEntries.length > 0 ? await buildCodeMap(placeEntries.map(p => p.code)) : {};

  function placeYearRangeText(startYear: number | null, endYear: number | null): string | null {
    if (startYear == null && endYear == null) return null;
    if (startYear != null && endYear != null) return `Year ${startYear} to ${endYear}`;
    if (startYear != null) return `Year ${startYear} on`;
    return `Until year ${endYear}`;
  }

  const rawImage = doc.image
  const imageInfo = rawImage ? {
    id: rawImage.id,
    url: rawImage.url ?? undefined,
    alt: rawImage.alt ?? undefined,
    filename: rawImage.filename ?? undefined,
  } : null
  const infoboxFieldDefs = INFOBOX_FIELDS[entityType] ?? [];
  const fixedFields = infoboxFieldDefs.map(def => ({
    def,
    value: (doc as Record<string, unknown>)[def.field],
  }));
  // Quick-facts strip (EN2): the same fixed fields the infobox shows, as a one-line summary at the
  // top -- minus status and the archetype field, since those already get their own badge.
  const archetypeFieldName = ARCHETYPE_FIELD_NAME[entityType] ?? null;
  const quickFacts = fixedFields
    .filter(({ def, value }) => def.field !== "status" && def.field !== archetypeFieldName && value != null && value !== "")
    .map(({ def, value }) => ({
      label: def.label,
      value: typeof value === "object" && value !== null
        ? (value as { name?: string }).name ?? String(value)
        : String(value),
    }));
  const infoboxDetails = (doc.details ?? [])
    .filter(d => d.inInfobox)
    .map(d => ({ label: d.label, value: d.value ?? "" }));

  return (
    <div className="max-w-6xl space-y-8">
      <Infobox
        collection={entityType}
        docId={doc.id}
        image={imageInfo}
        fixedFields={fixedFields}
        infoboxDetails={infoboxDetails}
      />

      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href={`/${entityType}`} className="hover:underline">{label}</Link>
          {parentEntry && (
            <>
              <span>/</span>
              <Link href={`/${entityType}/${parentEntry.code}`} className="hover:underline">
                {parentEntry.name}
              </Link>
            </>
          )}
        </div>

        <div className="mt-1 flex items-start gap-2">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">
                <EditableField collection={entityType} docId={doc.id} fieldName="name" value={doc.name} kind="text" className="text-2xl font-semibold" />
              </h1>
              {unkTagged && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold uppercase text-amber-800 dark:bg-amber-900/40 dark:text-amber-400">
                  UNK
                </span>
              )}
              {archetypeLabel && (
                <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {archetypeLabel}
                </span>
              )}
            </div>
            {code && <p className="font-mono text-xs text-muted-foreground">{code}</p>}
            {Array.isArray(doc.aliases) && doc.aliases.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Also known as: {(doc.aliases as { alias: string }[]).map(a => a.alias).join(", ")}
              </p>
            )}
            {(doc.status || quickFacts.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                {doc.status && <StatusBadge status={doc.status} />}
                {quickFacts.map(({ label, value }) => (
                  <span key={label} className="text-xs text-muted-foreground">
                    <span className="font-semibold">{label}:</span> {value}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
      <div className="min-w-0 flex-1">
      <EntryTabs
        actions={<RecordActions collection={entityType} id={doc.id} code={code} name={doc.name} status={doc.status} />}
        tabs={[
          {
            id: "overview",
            label: "Overview",
            content: (
              <>
                <EditableField collection={entityType} docId={doc.id} fieldName="summary" value={doc.summary} kind="textarea" placeholder="Click to add summary" className="text-sm" />


                {unkTagged && (
                  <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-700 dark:bg-amber-950/30">
                    <span className="font-semibold">Check this: </span>
                    <EditableField collection={entityType} docId={doc.id} fieldName="reviewNote" value={doc.reviewNote} kind="textarea" placeholder="Add review note" />
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Still to decide</p>
                  <EditableField collection={entityType} docId={doc.id} fieldName="gapPrompt" value={doc.gapPrompt} kind="textarea" placeholder="What still needs deciding?" className="text-sm" />
                </div>

                {isMotif && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Motif trace</p>
                    {motifEvents.length === 0 && <p className="text-sm italic text-muted-foreground">Not linked to any event yet.</p>}
                    {(() => {
                      type EraDoc = { code: string; name: string; startYear: number | null; endYear: number | null };
                      const eras = eraDocs as EraDoc[];
                      const eraFor = (year: number | null) =>
                        year == null ? null : eras.find(e => e.startYear != null && e.endYear != null && year >= e.startYear && year <= e.endYear) ?? null;
                      const groups = new Map<string, typeof motifEvents>();
                      for (const ev of motifEvents) {
                        const key = eraFor(ev.startYear)?.name ?? "No era";
                        if (!groups.has(key)) groups.set(key, []);
                        groups.get(key)!.push(ev);
                      }
                      return [...groups.entries()].map(([eraName, evs]) => (
                        <div key={eraName}>
                          <p className="text-xs font-semibold text-muted-foreground">{eraName}</p>
                          <ul className="ml-2 space-y-0.5">
                            {evs.map(ev => (
                              <li key={ev.id} className="text-sm">
                                <Link href={`/events/${ev.code}`} className="hover:underline">{ev.name}</Link>
                                {ev.arcNames.length > 0 && <span className="ml-2 text-xs text-muted-foreground">({ev.arcNames.join(", ")})</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ));
                    })()}
                  </div>
                )}

                {collFields.length > 0 && (
                  <div className="space-y-3">
                    {collFields.map(f => (
                      <div key={f.name} className="flex items-baseline gap-2">
                        <span className="w-32 shrink-0 text-xs font-semibold text-muted-foreground">{f.label}</span>
                        {f.kind !== "relationship" ? (
                          <EditableField
                            collection={entityType}
                            docId={doc.id}
                            fieldName={f.name}
                            value={(doc as Record<string, unknown>)[f.name] as string | number | boolean | null | undefined}
                            kind={f.kind}
                            options={f.options}
                            placeholder="Click to add"
                            className="flex-1 text-sm"
                          />
                        ) : (
                          <span className="flex-1 text-sm text-muted-foreground italic">
                            set via Relationships below
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {sheet && (
                  <section className="space-y-2">
                    <h2 className="text-sm font-semibold text-muted-foreground">{sheet.title}</h2>
                    <SheetEditor
                      collection={entityType}
                      docId={doc.id}
                      sections={sheet.sections}
                      answers={answers}
                      labels={sheetLabelsMap}
                      hiddenKeys={hiddenKeys}
                      customFields={customFields}
                      codeMap={codeMap}
                      openFirst={entityType === "characters"}
                      credit={sheet.credit}
                    />
                  </section>
                )}

                <DetailsEditor
                  collection={entityType}
                  docId={doc.id}
                  initial={nonSheetRows(doc.details).map(d => ({
                    id: d.id ?? undefined,
                    label: d.label,
                    value: d.value ?? "",
                    inInfobox: d.inInfobox ?? false,
                  }))}
                />

                {doc.body && (
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-muted-foreground">Notes</h2>
                    <pre className="whitespace-pre-wrap rounded-md border p-3 text-sm font-sans leading-relaxed">
                      {doc.body}
                    </pre>
                  </div>
                )}

                {subItems.length > 0 && (
                  <section className="space-y-2">
                    <h2 className="text-sm font-semibold text-muted-foreground">Sub-items</h2>
                    <ul className="divide-y rounded-md border">
                      {(subItems as EntryDoc[]).map(s => (
                        <li key={s.id}>
                          <Link href={`/${entityType}/${s.code ?? s.id}`} className="flex items-center gap-2 p-2.5 hover:bg-accent">
                            <span className="font-mono text-xs text-muted-foreground">{s.code}</span>
                            <span className="text-sm">{s.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            ),
          },
          {
            id: "connections",
            label: "Connections",
            content: (
              <>
                {entityType === "characters" && placeEntries.length > 0 && (
                  <section className="space-y-2">
                    <h2 className="text-sm font-semibold text-muted-foreground">Places</h2>
                    <ul className="divide-y rounded-md border">
                      {placeEntries.map(p => (
                        <li key={p.id} className="flex items-center gap-2 p-2.5 text-sm">
                          <Link href={`/locations/${p.code}`} className="flex-1 hover:underline">
                            <span className="font-mono text-xs text-muted-foreground">{p.code}</span>{" "}
                            {placeCodeMap[p.code]?.name ?? p.code}
                          </Link>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {RELATIONSHIP_TYPES.find(t => t.value === p.type)?.label ?? p.type}
                          </span>
                          {placeYearRangeText(p.startYear, p.endYear) && (
                            <span className="shrink-0 text-xs text-muted-foreground">{placeYearRangeText(p.startYear, p.endYear)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <RelationshipEditor myCode={code} initial={relEntries} />

                <RelationshipView code={code} name={doc.name} color={nodeKindFor(entityType).color} icon={nodeKindFor(entityType).icon} />

                <WhatLinksHere code={code} sources={CONNECTION_SOURCES} />
              </>
            ),
          },
          {
            id: "timeline",
            label: "Timeline",
            content: (
              <>
                <EntryTimelineTab
                  entryName={doc.name}
                  items={(linkedEvents as EventRow[]).map((ev): EntryTimelineItem => ({
                    code: ev.code ?? String(ev.id),
                    name: ev.name,
                    startYear: ev.startYear ?? null,
                    yearLabel: ev.yearLabel ?? null,
                    kind: "event",
                  }))}
                  eras={(eraDocs as EraRow[]).map((e): EntryTimelineEra => ({
                    code: e.code, name: e.name, startYear: e.startYear ?? null, endYear: e.endYear ?? null, color: e.color ?? null,
                  }))}
                  masterTimelineHref={`/timeline?highlight=${code}`}
                  eventHref={(c) => `/events/${c}`}
                />

                {locationMaps.length > 0 && (
                  <section className="space-y-2">
                    <h2 className="text-sm font-semibold text-muted-foreground">Maps</h2>
                    <ul className="flex flex-wrap gap-2">
                      {locationMaps.map(m => (
                        <li key={m.id}>
                          <Link href={`/maps/${m.code}`} className="rounded border px-2 py-1 text-sm hover:bg-accent">
                            {m.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {firstLocationMap && <MapCanvas map={firstLocationMap as unknown as MapData} editable={false} />}
                  </section>
                )}
              </>
            ),
          },
          {
            id: "writing",
            label: "Writing",
            content: (
              <WhatLinksHere
                code={code}
                sources={["text"]}
                heading="Mentioned in writing"
                emptyText="Not mentioned in any writing yet."
              />
            ),
          },
        ]}
      />
      </div>
      <aside className="w-full shrink-0 lg:sticky lg:top-4 lg:w-72 lg:self-start">
        <AiSidebar
          collection={entityType}
          code={code}
          docId={doc.id}
          currentDetails={(doc.details ?? []).map(d => ({ label: d.label, value: d.value ?? "" }))}
          sheetSections={sheet?.sections}
          interviewGaps={gaps.length > 0 ? gaps : undefined}
          autoOpenInterview={autoOpenInterview}
        />
      </aside>
      </div>
    </div>
  );
}

type EventRow = { id: number; code: string; name: string; yearLabel?: string | null; startYear?: number | null };
type EraRow = { code: string; name: string; startYear?: number | null; endYear?: number | null; color?: string | null };
