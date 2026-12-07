'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { appDb } from '@/db/index'
import * as schema from '@/db/schema'
import { syncLinksForRecord } from '@/lib/graph/sync'

// Step AR. Arc/theme-specific writes: the join tables (event_arcs, arc_themes, event_themes) and
// theme pairing. Everything else (name, claim, question, status, parent, delete) already goes
// through the generic updateFieldAction/createEntityAction/deleteEntityAction in
// lib/world/actions.ts, since arcs/themes are registered there like every other coded collection.

// ─── event_arcs ────────────────────────────────────────────────────────────────

export async function setEventArcAction(
  eventId: number, arcId: number, role: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.eventArcs).values({ eventId, arcId, role })
      .onConflictDoUpdate({ target: [schema.eventArcs.eventId, schema.eventArcs.arcId], set: { role } })
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeEventArcAction(eventId: number, arcId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.eventArcs).where(and(eq(schema.eventArcs.eventId, eventId), eq(schema.eventArcs.arcId, arcId)))
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── event_themes ──────────────────────────────────────────────────────────────

export async function setEventThemeAction(
  eventId: number, themeId: number, polarity: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.eventThemes).values({ eventId, themeId, polarity })
      .onConflictDoUpdate({ target: [schema.eventThemes.eventId, schema.eventThemes.themeId], set: { polarity } })
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeEventThemeAction(eventId: number, themeId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.eventThemes).where(and(eq(schema.eventThemes.eventId, eventId), eq(schema.eventThemes.themeId, themeId)))
    await syncLinksForRecord('events', eventId)
    revalidatePath('/events')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── arc_themes ─────────────────────────────────────────────────────────────────

export async function setArcThemeAction(
  arcId: number, themeId: number, stance: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.arcThemes).values({ arcId, themeId, stance })
      .onConflictDoUpdate({ target: [schema.arcThemes.arcId, schema.arcThemes.themeId], set: { stance } })
    await syncLinksForRecord('arcs', arcId)
    revalidatePath('/arcs')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeArcThemeAction(arcId: number, themeId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.arcThemes).where(and(eq(schema.arcThemes.arcId, arcId), eq(schema.arcThemes.themeId, themeId)))
    await syncLinksForRecord('arcs', arcId)
    revalidatePath('/arcs')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── story_themes (step EN4) ────────────────────────────────────────────────────
// A story's own theme links, independent of any arc it sits under -- same shape and pattern as
// arc_themes/event_themes above. Built 2026-12-07 to close the gap flagged in next.md: EN4 added
// the table and migration but never this action/UI/link-sync.

export async function setStoryThemeAction(
  storyId: number, themeId: number, stance: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.insert(schema.storyThemes).values({ storyId, themeId, stance })
      .onConflictDoUpdate({ target: [schema.storyThemes.storyId, schema.storyThemes.themeId], set: { stance } })
    await syncLinksForRecord('stories', storyId)
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeStoryThemeAction(storyId: number, themeId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await appDb.delete(schema.storyThemes).where(and(eq(schema.storyThemes.storyId, storyId), eq(schema.storyThemes.themeId, themeId)))
    await syncLinksForRecord('stories', storyId)
    revalidatePath('/stories')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── Story Builder popup's "Themes and arc" question (AR8) ────────────────────
// Applies one arc/theme link to every event the story currently dramatizes (storyDramatizes).
// A story has no arc/theme link of its own (rule 22) -- this is the bulk convenience the popup
// offers; removing or changing one event's own link still happens on that event's own page (AR4).

export async function addArcToStoryEventsAction(
  storyId: number, arcId: number, role: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const dramatized = await appDb.select({ eventId: schema.storyDramatizes.eventId })
      .from(schema.storyDramatizes).where(eq(schema.storyDramatizes.storyId, storyId))
    if (dramatized.length === 0) return { ok: false, error: 'Add this story\'s events first -- there is nothing to tag yet.' }
    for (const { eventId } of dramatized) {
      await appDb.insert(schema.eventArcs).values({ eventId, arcId, role })
        .onConflictDoUpdate({ target: [schema.eventArcs.eventId, schema.eventArcs.arcId], set: { role } })
      await syncLinksForRecord('events', eventId)
    }
    revalidatePath('/story-builder')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function addThemeToStoryEventsAction(
  storyId: number, themeId: number, polarity: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const dramatized = await appDb.select({ eventId: schema.storyDramatizes.eventId })
      .from(schema.storyDramatizes).where(eq(schema.storyDramatizes.storyId, storyId))
    if (dramatized.length === 0) return { ok: false, error: 'Add this story\'s events first -- there is nothing to tag yet.' }
    for (const { eventId } of dramatized) {
      await appDb.insert(schema.eventThemes).values({ eventId, themeId, polarity })
        .onConflictDoUpdate({ target: [schema.eventThemes.eventId, schema.eventThemes.themeId], set: { polarity } })
      await syncLinksForRecord('events', eventId)
    }
    revalidatePath('/story-builder')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeArcFromStoryEventsAction(storyId: number, arcId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    const dramatized = await appDb.select({ eventId: schema.storyDramatizes.eventId })
      .from(schema.storyDramatizes).where(eq(schema.storyDramatizes.storyId, storyId))
    for (const { eventId } of dramatized) {
      await appDb.delete(schema.eventArcs).where(and(eq(schema.eventArcs.eventId, eventId), eq(schema.eventArcs.arcId, arcId)))
      await syncLinksForRecord('events', eventId)
    }
    revalidatePath('/story-builder')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function removeThemeFromStoryEventsAction(storyId: number, themeId: number): Promise<{ ok: boolean; error?: string }> {
  try {
    const dramatized = await appDb.select({ eventId: schema.storyDramatizes.eventId })
      .from(schema.storyDramatizes).where(eq(schema.storyDramatizes.storyId, storyId))
    for (const { eventId } of dramatized) {
      await appDb.delete(schema.eventThemes).where(and(eq(schema.eventThemes.eventId, eventId), eq(schema.eventThemes.themeId, themeId)))
      await syncLinksForRecord('events', eventId)
    }
    revalidatePath('/story-builder')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── theme pairing ──────────────────────────────────────────────────────────────
// Sets inverseThemeId on both rows of a pair (or clears both). A pressure theme (Hunger,
// Restriction, Belonging) has no inverse by design (see "Story architecture" in the plan) --
// this action doesn't enforce that, since Bobby is the one deciding which themes pair, not a rule.

export async function pairThemesAction(
  themeId: number, inverseThemeId: number | null
): Promise<{ ok: boolean; error?: string }> {
  try {
    const [current] = await appDb.select({ inverseThemeId: schema.themes.inverseThemeId })
      .from(schema.themes).where(eq(schema.themes.id, themeId)).limit(1)
    if (!current) return { ok: false, error: 'Theme not found' }

    // Unpair the old inverse first, if any, so a theme is never left pointing at one that no
    // longer points back.
    if (current.inverseThemeId != null) {
      await appDb.update(schema.themes).set({ inverseThemeId: null, updatedAt: new Date() })
        .where(eq(schema.themes.id, current.inverseThemeId))
    }
    await appDb.update(schema.themes).set({ inverseThemeId, updatedAt: new Date() }).where(eq(schema.themes.id, themeId))
    if (inverseThemeId != null) {
      await appDb.update(schema.themes).set({ inverseThemeId: themeId, updatedAt: new Date() }).where(eq(schema.themes.id, inverseThemeId))
    }
    revalidatePath('/themes')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ─── reparent an arc (AR2's tree, hard rule 15: the hierarchy is a generic parentId) ──────────────
// Named distinctly from updateFieldAction's own generic field path (which world-tree.tsx calls with
// the literal field name 'parent' for drag-reparent -- a pre-existing mismatch against the real
// 'parentId' column and isLinkRelevantField's check, logged in the error log, not fixed here since
// it is pre-existing and out of this step's scope). This action always uses the real column name.

export async function setArcParentAction(arcId: number, parentId: number | null): Promise<{ ok: boolean; error?: string }> {
  try {
    if (parentId === arcId) return { ok: false, error: 'An arc cannot be its own parent.' }
    if (parentId != null) {
      // Cycle check: parentId must not be a descendant of arcId.
      const all = await appDb.select({ id: schema.arcs.id, parentId: schema.arcs.parentId }).from(schema.arcs)
      function isDescendant(childId: number, ancestorId: number): boolean {
        const child = all.find(a => a.id === childId)
        if (!child?.parentId) return false
        if (child.parentId === ancestorId) return true
        return isDescendant(child.parentId, ancestorId)
      }
      if (isDescendant(parentId, arcId)) return { ok: false, error: 'Cannot move an arc under its own descendant.' }
    }
    await appDb.update(schema.arcs).set({ parentId, updatedAt: new Date() }).where(eq(schema.arcs.id, arcId))
    await syncLinksForRecord('arcs', arcId)
    revalidatePath('/arcs')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}
