import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { appDb } from "@/db/index";
import * as schema from "@/db/schema";

// Step AR. Arc-, theme- and motif-specific reads. Generic CRUD (create, field edit, delete, the
// generic entry page's parent/tags/image enrichment) already works for `arcs`/`themes` through the
// existing generic machinery (lib/world/queries.ts, lib/world/actions.ts) since they are registered
// there like every other coded collection -- this file is only the AR-specific joins.

export type ArcRow = typeof schema.arcs.$inferSelect;
export type ThemeRow = typeof schema.themes.$inferSelect;

// ─── Arcs tree (AR2) ──────────────────────────────────────────────────────────

export async function getAllArcs(): Promise<ArcRow[]> {
  return appDb.select().from(schema.arcs).orderBy(schema.arcs.scale, schema.arcs.sortOrder);
}

// ─── Arc detail (AR3) ─────────────────────────────────────────────────────────

export type ArcEventRef = { id: number; code: string; name: string; startYear: number | null; role: string };

// An arc's events, in year order (nulls last), with the role each one plays in the arc's claim.
export async function getArcEvents(arcId: number): Promise<ArcEventRef[]> {
  const rows = await appDb
    .select({
      id: schema.events.id, code: schema.events.code, name: schema.events.name,
      startYear: schema.events.startYear, role: schema.eventArcs.role,
    })
    .from(schema.eventArcs)
    .innerJoin(schema.events, eq(schema.events.id, schema.eventArcs.eventId))
    .where(eq(schema.eventArcs.arcId, arcId));
  return rows.sort((a, b) => {
    if (a.startYear == null && b.startYear == null) return 0;
    if (a.startYear == null) return 1;
    if (b.startYear == null) return -1;
    return a.startYear - b.startYear;
  });
}

export type ArcEventForRoleCheck = {
  code: string; name: string; startYear: number | null; role: string;
  summary: string | null; whatHappened: string | null;
};

// Same join as getArcEvents above, plus enough of each event's own text for the AI role-tag
// prompt (Phase 13 Stage 7) to have something to go on besides a bare name.
export async function getArcEventsForRoleCheck(arcId: number): Promise<ArcEventForRoleCheck[]> {
  return appDb
    .select({
      code: schema.events.code, name: schema.events.name, startYear: schema.events.startYear,
      role: schema.eventArcs.role, summary: schema.events.summary, whatHappened: schema.events.whatHappened,
    })
    .from(schema.eventArcs)
    .innerJoin(schema.events, eq(schema.events.id, schema.eventArcs.eventId))
    .where(eq(schema.eventArcs.arcId, arcId));
}

export type ArcThemeRef = { id: number; code: string; name: string; stance: string };

export async function getArcThemes(arcId: number): Promise<ArcThemeRef[]> {
  return appDb
    .select({ id: schema.themes.id, code: schema.themes.code, name: schema.themes.name, stance: schema.arcThemes.stance })
    .from(schema.arcThemes)
    .innerJoin(schema.themes, eq(schema.themes.id, schema.arcThemes.themeId))
    .where(eq(schema.arcThemes.arcId, arcId));
}

// ─── story_themes (step EN4) ────────────────────────────────────────────────────
// A story's own theme links, independent of any arc it sits under (Bobby's 2026-11-28 decision,
// same shape as arc_themes -- see traveler-wiki-build-plan.md's Phase 11 Track A). Distinct from
// `StoryThemeRef` above, which is AR8's read-only aggregation across a story's dramatized events.

export type StoryOwnThemeRef = { id: number; code: string; name: string; stance: string };

export async function getStoryThemes(storyId: number): Promise<StoryOwnThemeRef[]> {
  return appDb
    .select({ id: schema.themes.id, code: schema.themes.code, name: schema.themes.name, stance: schema.storyThemes.stance })
    .from(schema.storyThemes)
    .innerJoin(schema.themes, eq(schema.themes.id, schema.storyThemes.themeId))
    .where(eq(schema.storyThemes.storyId, storyId));
}

export type ThemeStoryRef = { id: number; code: string; name: string; stance: string };

export async function getThemeStories(themeId: number): Promise<ThemeStoryRef[]> {
  return appDb
    .select({ id: schema.stories.id, code: schema.stories.code, name: schema.stories.name, stance: schema.storyThemes.stance })
    .from(schema.storyThemes)
    .innerJoin(schema.stories, eq(schema.stories.id, schema.storyThemes.storyId))
    .where(eq(schema.storyThemes.themeId, themeId));
}

// ─── Event edit view additions (AR4) ──────────────────────────────────────────

export type EventArcRef = { id: number; code: string; name: string; scale: string; role: string };

export async function getEventArcs(eventId: number): Promise<EventArcRef[]> {
  return appDb
    .select({ id: schema.arcs.id, code: schema.arcs.code, name: schema.arcs.name, scale: schema.arcs.scale, role: schema.eventArcs.role })
    .from(schema.eventArcs)
    .innerJoin(schema.arcs, eq(schema.arcs.id, schema.eventArcs.arcId))
    .where(eq(schema.eventArcs.eventId, eventId));
}

export type EventThemeRef = { id: number; code: string; name: string; polarity: string };

export async function getEventThemes(eventId: number): Promise<EventThemeRef[]> {
  return appDb
    .select({ id: schema.themes.id, code: schema.themes.code, name: schema.themes.name, polarity: schema.eventThemes.polarity })
    .from(schema.eventThemes)
    .innerJoin(schema.themes, eq(schema.themes.id, schema.eventThemes.themeId))
    .where(eq(schema.eventThemes.eventId, eventId));
}

// ─── Themes page (AR5) ─────────────────────────────────────────────────────────

export type ThemeWithInverse = ThemeRow & {
  inverse: { id: number; code: string; name: string } | null;
  arcCount: number;
  eventCount: number;
  storyCount: number;
};

export async function getAllThemesWithInverse(): Promise<ThemeWithInverse[]> {
  const themes = await appDb.select().from(schema.themes).orderBy(schema.themes.strand, schema.themes.name);
  if (themes.length === 0) return [];

  const inverseIds = [...new Set(themes.map(t => t.inverseThemeId).filter((id): id is number => id != null))];
  const inverses = inverseIds.length
    ? await appDb.select({ id: schema.themes.id, code: schema.themes.code, name: schema.themes.name })
        .from(schema.themes).where(inArray(schema.themes.id, inverseIds))
    : [];
  const inverseById = new Map(inverses.map(i => [i.id, i]));

  const themeIds = themes.map(t => t.id);
  const [arcCounts, eventCounts, storyCounts] = await Promise.all([
    appDb.select({ themeId: schema.arcThemes.themeId }).from(schema.arcThemes).where(inArray(schema.arcThemes.themeId, themeIds)),
    appDb.select({ themeId: schema.eventThemes.themeId }).from(schema.eventThemes).where(inArray(schema.eventThemes.themeId, themeIds)),
    appDb.select({ themeId: schema.storyThemes.themeId }).from(schema.storyThemes).where(inArray(schema.storyThemes.themeId, themeIds)),
  ]);
  const arcCountOf = new Map<number, number>();
  for (const r of arcCounts) arcCountOf.set(r.themeId, (arcCountOf.get(r.themeId) ?? 0) + 1);
  const eventCountOf = new Map<number, number>();
  for (const r of eventCounts) eventCountOf.set(r.themeId, (eventCountOf.get(r.themeId) ?? 0) + 1);
  const storyCountOf = new Map<number, number>();
  for (const r of storyCounts) storyCountOf.set(r.themeId, (storyCountOf.get(r.themeId) ?? 0) + 1);

  return themes.map(t => ({
    ...t,
    inverse: t.inverseThemeId != null ? (inverseById.get(t.inverseThemeId) ?? null) : null,
    arcCount: arcCountOf.get(t.id) ?? 0,
    eventCount: eventCountOf.get(t.id) ?? 0,
    storyCount: storyCountOf.get(t.id) ?? 0,
  }));
}

// ─── Theme detail / timeline strip / motif trace (AR6) ────────────────────────

export type ThemeArcRef = { id: number; code: string; name: string; scale: string; stance: string };

export async function getThemeArcs(themeId: number): Promise<ThemeArcRef[]> {
  return appDb
    .select({ id: schema.arcs.id, code: schema.arcs.code, name: schema.arcs.name, scale: schema.arcs.scale, stance: schema.arcThemes.stance })
    .from(schema.arcThemes)
    .innerJoin(schema.arcs, eq(schema.arcs.id, schema.arcThemes.arcId))
    .where(eq(schema.arcThemes.themeId, themeId));
}

export type ThemeEventRef = { id: number; code: string; name: string; startYear: number | null; polarity: string };

export async function getThemeEvents(themeId: number): Promise<ThemeEventRef[]> {
  const rows = await appDb
    .select({
      id: schema.events.id, code: schema.events.code, name: schema.events.name,
      startYear: schema.events.startYear, polarity: schema.eventThemes.polarity,
    })
    .from(schema.eventThemes)
    .innerJoin(schema.events, eq(schema.events.id, schema.eventThemes.eventId))
    .where(eq(schema.eventThemes.themeId, themeId));
  return rows.sort((a, b) => (a.startYear ?? Infinity) - (b.startYear ?? Infinity));
}

// A motif is a lore entry with category = 'motif' (see db/schema.ts's AR comment). Its trace is
// every event it is already linked to through the ordinary event_involves join -- no AR schema
// needed, this already works today for any lore entry.
export type MotifEventRef = { id: number; code: string; name: string; startYear: number | null; arcNames: string[] };

export async function getMotifEvents(loreId: number): Promise<MotifEventRef[]> {
  const eventRows = await appDb
    .select({ id: schema.events.id, code: schema.events.code, name: schema.events.name, startYear: schema.events.startYear })
    .from(schema.eventInvolves)
    .innerJoin(schema.events, eq(schema.events.id, schema.eventInvolves.eventId))
    .where(and(eq(schema.eventInvolves.entryCollection, "lore"), eq(schema.eventInvolves.entryId, loreId)));
  if (eventRows.length === 0) return [];

  const eventIds = eventRows.map(r => r.id);
  const arcRows = await appDb
    .select({ eventId: schema.eventArcs.eventId, name: schema.arcs.name })
    .from(schema.eventArcs)
    .innerJoin(schema.arcs, eq(schema.arcs.id, schema.eventArcs.arcId))
    .where(inArray(schema.eventArcs.eventId, eventIds));
  const arcNamesByEvent = new Map<number, string[]>();
  for (const r of arcRows) {
    if (!arcNamesByEvent.has(r.eventId)) arcNamesByEvent.set(r.eventId, []);
    arcNamesByEvent.get(r.eventId)!.push(r.name);
  }

  return eventRows
    .map(r => ({ id: r.id, code: r.code, name: r.name, startYear: r.startYear, arcNames: arcNamesByEvent.get(r.id) ?? [] }))
    .sort((a, b) => (a.startYear ?? Infinity) - (b.startYear ?? Infinity));
}

export async function getAllMotifs(): Promise<{ id: number; code: string; name: string }[]> {
  return appDb.select({ id: schema.lore.id, code: schema.lore.code, name: schema.lore.name })
    .from(schema.lore).where(eq(schema.lore.category, "motif"));
}

// ─── Story Builder popup's "Themes and arc" question (AR8) ────────────────────
// A story has no arc/theme link of its own (rule 22: arc and theme links attach to events only) --
// this aggregates across the story's own events (storyDramatizes), deduped, so the popup can show
// and bulk-edit what the story's events already argue.

export type StoryArcRef = { id: number; code: string; name: string; scale: string };
export type StoryThemeRef = { id: number; code: string; name: string };

export async function getStoryArcsAndThemes(storyId: number): Promise<{ arcs: StoryArcRef[]; themes: StoryThemeRef[] }> {
  const dramatized = await appDb.select({ eventId: schema.storyDramatizes.eventId })
    .from(schema.storyDramatizes).where(eq(schema.storyDramatizes.storyId, storyId));
  const eventIds = dramatized.map(d => d.eventId);
  if (eventIds.length === 0) return { arcs: [], themes: [] };

  const [arcRows, themeRows] = await Promise.all([
    appDb.select({ id: schema.arcs.id, code: schema.arcs.code, name: schema.arcs.name, scale: schema.arcs.scale })
      .from(schema.eventArcs).innerJoin(schema.arcs, eq(schema.arcs.id, schema.eventArcs.arcId))
      .where(inArray(schema.eventArcs.eventId, eventIds)),
    appDb.select({ id: schema.themes.id, code: schema.themes.code, name: schema.themes.name })
      .from(schema.eventThemes).innerJoin(schema.themes, eq(schema.themes.id, schema.eventThemes.themeId))
      .where(inArray(schema.eventThemes.eventId, eventIds)),
  ]);

  const arcs = [...new Map(arcRows.map(a => [a.id, a])).values()];
  const themes = [...new Map(themeRows.map(t => [t.id, t])).values()];
  return { arcs, themes };
}

// ─── Coverage view (AR7) ────────────────────────────────────────────────────────

export type CoverageFlags = {
  orphanEvents: { id: number; code: string; name: string }[]; // no arc and no theme
  orphanStories: { id: number; code: string; name: string }[]; // no event of theirs has an arc
  erasMissingLarge: { id: number; code: string; name: string }[];
  erasMissingSmall: { id: number; code: string; name: string }[];
  arcsWithNoClaim: { id: number; code: string; name: string }[];
  themesWithNoInverseOrEvents: { id: number; code: string; name: string; reason: string }[];
};

export async function getCoverage(): Promise<CoverageFlags> {
  const [events, stories, eras, arcs, themes, eventArcRows, eventThemeRows, arcThemeRows, storyDramatizeRows] = await Promise.all([
    appDb.select({ id: schema.events.id, code: schema.events.code, name: schema.events.name, scope: schema.events.scope, startYear: schema.events.startYear }).from(schema.events),
    appDb.select({ id: schema.stories.id, code: schema.stories.code, name: schema.stories.name }).from(schema.stories),
    appDb.select({ id: schema.eras.id, code: schema.eras.code, name: schema.eras.name, startYear: schema.eras.startYear, endYear: schema.eras.endYear }).from(schema.eras),
    appDb.select({ id: schema.arcs.id, code: schema.arcs.code, name: schema.arcs.name, claim: schema.arcs.claim }).from(schema.arcs),
    appDb.select({ id: schema.themes.id, code: schema.themes.code, name: schema.themes.name, inverseThemeId: schema.themes.inverseThemeId, strand: schema.themes.strand }).from(schema.themes),
    appDb.select({ eventId: schema.eventArcs.eventId }).from(schema.eventArcs),
    appDb.select({ eventId: schema.eventThemes.eventId, themeId: schema.eventThemes.themeId }).from(schema.eventThemes),
    appDb.select({ themeId: schema.arcThemes.themeId }).from(schema.arcThemes),
    appDb.select({ storyId: schema.storyDramatizes.storyId, eventId: schema.storyDramatizes.eventId }).from(schema.storyDramatizes),
  ]);

  const eventsWithArc = new Set(eventArcRows.map(r => r.eventId));
  const eventsWithTheme = new Set(eventThemeRows.map(r => r.eventId));
  const themesWithEvents = new Set(eventThemeRows.map(r => r.themeId));
  const themesWithArcs = new Set(arcThemeRows.map(r => r.themeId));

  const orphanEvents = events.filter(e => !eventsWithArc.has(e.id) && !eventsWithTheme.has(e.id));

  const storyHasArcEvent = new Map<number, boolean>();
  for (const d of storyDramatizeRows) {
    if (eventsWithArc.has(d.eventId)) storyHasArcEvent.set(d.storyId, true);
  }
  const orphanStories = stories.filter(s => !storyHasArcEvent.get(s.id));

  const inEra = (era: { startYear: number | null; endYear: number | null }, year: number | null) =>
    year != null && era.startYear != null && era.endYear != null && year >= era.startYear && year <= era.endYear;
  const erasMissingLarge = eras.filter(era => !events.some(e => e.scope === "large" && inEra(era, e.startYear)));
  const erasMissingSmall = eras.filter(era => !events.some(e => e.scope === "small" && inEra(era, e.startYear)));

  const arcsWithNoClaim = arcs.filter(a => !a.claim || !a.claim.trim());

  const themesWithNoInverseOrEvents = themes
    .filter(t => t.strand !== "pressure" && t.inverseThemeId == null && !themesWithEvents.has(t.id) && !themesWithArcs.has(t.id))
    .map(t => ({ id: t.id, code: t.code, name: t.name, reason: "No inverse, no events, no arcs" }));

  return {
    orphanEvents, orphanStories, erasMissingLarge, erasMissingSmall, arcsWithNoClaim, themesWithNoInverseOrEvents,
  };
}
