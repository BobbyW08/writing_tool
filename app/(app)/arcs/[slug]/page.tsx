import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { movedTo } from "@/lib/codes-history";
import { getEntryByCode, getEntryBySlug, getSubItems } from "@/lib/world/queries";
import { getAllThemesWithInverse, getArcEvents, getArcThemes } from "@/lib/arcs/queries";
import { setArcThemeAction, removeArcThemeAction } from "@/lib/arcs/actions";
import { EditableField } from "@/components/editable-field";
import { RecordActions } from "@/components/record-actions";
import { WhatLinksHere } from "@/components/what-links-here";
import { LinkedPicker } from "@/components/linked-picker";
import { ArcRoleSidebar } from "@/components/arc-role-sidebar";

const CODE_RE = /^V\d{1,6}$/i;

type ArcDoc = {
  id: number;
  code: string;
  name: string;
  scale: string;
  claim: string | null;
  status: string | null;
  reviewNote: string | null;
  gapPrompt: string | null;
  tagIds: number[] | null;
  parent?: { id: number; code: string; name: string } | null;
};

const SCALE_LABEL: Record<string, string> = { era: "Era", arc: "Arc", story: "Story" };
const STANCE_OPTIONS = [
  { label: "Expresses", value: "expresses" },
  { label: "Inverts", value: "inverts" },
  { label: "Unresolved", value: "unresolved" },
];

export default async function ArcReadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const arc = CODE_RE.test(slug.toUpperCase())
    ? await getEntryByCode("arcs", slug)
    : await getEntryBySlug("arcs", slug);
  if (!arc) {
    const moved = CODE_RE.test(slug.toUpperCase()) ? await movedTo(slug) : null;
    if (moved) redirect(moved);
    notFound();
  }

  const doc = arc as unknown as ArcDoc;
  const code = doc.code ?? "";

  const [children, events, arcThemes, allThemes] = await Promise.all([
    getSubItems("arcs", doc.id),
    getArcEvents(doc.id),
    getArcThemes(doc.id),
    getAllThemesWithInverse(),
  ]);
  const childArcs = children as unknown as { id: number; code: string; name: string; scale: string }[];

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/arcs" className="hover:underline">Arcs</Link>
          {doc.parent && (
            <>
              <span>/</span>
              <Link href={`/arcs/${doc.parent.code}`} className="hover:underline">{doc.parent.name}</Link>
            </>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-start gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                {SCALE_LABEL[doc.scale] ?? doc.scale}
              </span>
              <h1 className="text-2xl font-semibold">
                <EditableField collection="arcs" docId={doc.id} fieldName="name" value={doc.name} kind="text" className="text-2xl font-semibold" />
              </h1>
            </div>
            {code && <p className="font-mono text-xs text-muted-foreground">{code}</p>}
          </div>
          <RecordActions collection="arcs" id={doc.id} code={code} name={doc.name} status={doc.status} />
        </div>
        <Link href={`/timeline?highlight=${code}`} className="mt-1 inline-block text-xs text-blue-700 hover:underline dark:text-blue-300">
          View in the master timeline
        </Link>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Claim</p>
        <EditableField
          collection="arcs" docId={doc.id} fieldName="claim" value={doc.claim} kind="textarea"
          placeholder="Where does Sero stand here, and what does it cost him?" className="w-full text-sm"
        />
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Still to decide</p>
        <EditableField collection="arcs" docId={doc.id} fieldName="gapPrompt" value={doc.gapPrompt} kind="textarea" placeholder="What still needs deciding?" className="text-sm" />
      </div>

      {childArcs.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contains</p>
          <ul className="space-y-1 text-sm">
            {childArcs.map(c => (
              <li key={c.id}>
                <span className="mr-2 rounded bg-muted px-1 py-0.5 text-[10px] uppercase text-muted-foreground">{SCALE_LABEL[c.scale] ?? c.scale}</span>
                <Link href={`/arcs/${c.code}`} className="font-medium hover:underline">{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <LinkedPicker
        title="Themes"
        current={arcThemes.map(t => ({ id: t.id, code: t.code, name: t.name, tag: t.stance }))}
        options={allThemes.map(t => ({ id: t.id, code: t.code, name: t.name }))}
        tagOptions={STANCE_OPTIONS}
        tagLabel="Stance"
        hrefBase="/themes#"
        onAdd={setArcThemeAction.bind(null, doc.id)}
        onRemove={removeArcThemeAction.bind(null, doc.id)}
      />

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Events, in order</p>
        {events.length === 0 && <p className="text-sm text-muted-foreground italic">None yet. Add this arc to an event from the event's page.</p>}
        <ul className="space-y-1 text-sm">
          {events.map(e => (
            <li key={e.id} className="flex items-center gap-2">
              {e.startYear != null && <span className="font-mono text-xs text-muted-foreground">Y{e.startYear}</span>}
              <Link href={`/events/${e.code}`} className="font-medium hover:underline">{e.name}</Link>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">{e.role}</span>
            </li>
          ))}
        </ul>
      </div>

      {events.length > 0 && <ArcRoleSidebar arcCode={code} />}

      <WhatLinksHere code={code} />
    </div>
  );
}
