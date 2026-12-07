import Link from "next/link";
import { getAllThemesWithInverse, getThemeArcs, getThemeEvents, getThemeStories, type ThemeWithInverse } from "@/lib/arcs/queries";
import { buildCodeMap } from "@/lib/world/queries";
import { EditableField } from "@/components/editable-field";
import { RecordActions } from "@/components/record-actions";
import { ThemePairPicker } from "@/components/theme-pair-picker";
import { SheetEditor } from "@/components/sheet-editor";
import { getEntitySheet } from "@/lib/sheets/templates";
import { sheetAnswers, sheetLabels, hiddenSheetKeys, customSheetFields } from "@/lib/sheets/answers";

const STRAND_OPTIONS = [
  { label: "Development", value: "development" },
  { label: "Decency", value: "decency" },
  { label: "Pressure", value: "pressure" },
  { label: "Custom", value: "custom" },
];

const POLARITY_DOT: Record<string, string> = {
  expresses: "bg-emerald-500",
  inverts: "bg-amber-500",
  unresolved: "bg-muted-foreground",
};

// AR6's theme timeline strip: this theme's own events only, positioned by year and colored by
// polarity -- a small, theme-scoped visual, not a change to the shared master timeline component
// (components/timeline-view-inner.tsx), which stays as live-verified in step SB8.
function ThemeStrip({ events }: { events: { id: number; code: string; name: string; startYear: number | null; polarity: string }[] }) {
  const dated = events.filter(e => e.startYear != null) as { id: number; code: string; name: string; startYear: number; polarity: string }[];
  if (dated.length === 0) return null;
  const years = dated.map(e => e.startYear);
  const min = Math.min(...years);
  const max = Math.max(...years);
  const span = Math.max(max - min, 1);
  const pct = (y: number) => ((y - min) / span) * 100;

  return (
    <div className="relative mt-1 h-6 rounded border bg-muted/20">
      {dated.map(e => (
        <Link
          key={e.id}
          href={`/events/${e.code}`}
          title={`${e.name} (Y${e.startYear}, ${e.polarity})`}
          className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${POLARITY_DOT[e.polarity] ?? "bg-muted-foreground"}`}
          style={{ left: `${Math.max(2, Math.min(98, pct(e.startYear)))}%` }}
        />
      ))}
    </div>
  );
}

async function ThemeSide({ theme, pairCandidates }: { theme: ThemeWithInverse; pairCandidates: { id: number; code: string; name: string }[] }) {
  const [arcs, events, stories] = await Promise.all([getThemeArcs(theme.id), getThemeEvents(theme.id), getThemeStories(theme.id)]);
  const sheet = getEntitySheet("themes", null);
  const answers = sheetAnswers(theme.details);
  const codeMap = await buildCodeMap(Object.values(answers));
  return (
    <div id={theme.code} className="flex-1 space-y-2 rounded-md border p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">
          <EditableField collection="themes" docId={theme.id} fieldName="name" value={theme.name} kind="text" className="font-semibold" />
        </h3>
        <RecordActions collection="themes" id={theme.id} code={theme.code} name={theme.name} status={theme.status} />
      </div>
      <div className="flex items-center gap-2">
        <p className="font-mono text-xs text-muted-foreground">{theme.code}</p>
        <Link href={`/timeline?highlight=${theme.code}`} className="text-xs text-blue-700 hover:underline dark:text-blue-300">
          View in master timeline
        </Link>
      </div>
      <ThemeStrip events={events} />
      <EditableField collection="themes" docId={theme.id} fieldName="question" value={theme.question} kind="textarea" placeholder="What does this theme ask?" className="text-sm" />
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>Strand:</span>
        <EditableField collection="themes" docId={theme.id} fieldName="strand" value={theme.strand} kind="select" options={STRAND_OPTIONS} />
      </div>
      {theme.strand !== "pressure" && (
        <ThemePairPicker
          themeId={theme.id}
          currentInverseId={theme.inverseThemeId}
          options={pairCandidates.filter(c => c.id !== theme.id)}
        />
      )}
      {arcs.length > 0 && (
        <div className="space-y-0.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Arcs</p>
          {arcs.map(a => (
            <div key={a.id} className="text-sm">
              <Link href={`/arcs/${a.code}`} className="hover:underline">{a.name}</Link>
              <span className="ml-1 rounded bg-muted px-1 py-0.5 text-[10px] uppercase text-muted-foreground">{a.stance}</span>
            </div>
          ))}
        </div>
      )}
      {events.length > 0 && (
        <div className="space-y-0.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Events</p>
          {events.map(e => (
            <div key={e.id} className="text-sm">
              <Link href={`/events/${e.code}`} className="hover:underline">{e.name}</Link>
              <span className="ml-1 rounded bg-muted px-1 py-0.5 text-[10px] uppercase text-muted-foreground">{e.polarity}</span>
            </div>
          ))}
        </div>
      )}
      {stories.length > 0 && (
        <div className="space-y-0.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Stories</p>
          {stories.map(s => (
            <div key={s.id} className="text-sm">
              <Link href={`/stories/${s.code}`} className="hover:underline">{s.name}</Link>
              <span className="ml-1 rounded bg-muted px-1 py-0.5 text-[10px] uppercase text-muted-foreground">{s.stance}</span>
            </div>
          ))}
        </div>
      )}
      {arcs.length === 0 && events.length === 0 && stories.length === 0 && <p className="text-xs italic text-muted-foreground">Not linked to anything yet.</p>}
      {sheet && (
        <SheetEditor
          collection="themes"
          docId={theme.id}
          sections={sheet.sections}
          answers={answers}
          labels={sheetLabels(theme.details)}
          hiddenKeys={hiddenSheetKeys(theme.details)}
          customFields={customSheetFields(theme.details)}
          codeMap={codeMap}
          credit={sheet.credit}
        />
      )}
    </div>
  );
}

export default async function ThemesPage() {
  const themes = await getAllThemesWithInverse();
  const pairCandidates = themes.filter(t => t.strand !== "pressure").map(t => ({ id: t.id, code: t.code, name: t.name }));

  const shown = new Set<number>();
  const pairs: { a: ThemeWithInverse; b: ThemeWithInverse | null }[] = [];
  for (const t of themes) {
    if (shown.has(t.id)) continue;
    shown.add(t.id);
    const inverse = t.inverseThemeId != null ? themes.find(o => o.id === t.inverseThemeId) ?? null : null;
    if (inverse) shown.add(inverse.id);
    pairs.push({ a: t, b: inverse });
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Themes</h1>
        <p className="text-sm text-muted-foreground">Each theme is a question. Development, Decency and pressure strands (Hunger, Restriction, Belonging) carry the story.</p>
      </div>
      {themes.length === 0 && (
        <p className="text-sm text-muted-foreground italic">
          No themes yet. Run `scripts/seed-themes.ts` after the step AR migration is applied.
        </p>
      )}
      <div className="space-y-4">
        {pairs.map(({ a, b }) => (
          <div key={a.id} className="flex flex-col gap-4 sm:flex-row">
            <ThemeSide theme={a} pairCandidates={pairCandidates} />
            {b && <ThemeSide theme={b} pairCandidates={pairCandidates} />}
          </div>
        ))}
      </div>
    </div>
  );
}
