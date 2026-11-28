// Client-safe constants for step B2's Story Builder helper chips: kept separate from
// lib/ai/story-helpers.ts (which pulls in buildAiContext, getGraphFromCode and askAI -- a chain
// that ends in 'server-only' code) so components/story-builder-ai-panel.tsx can render the button
// labels without bundling any of that into the client.

export type HelperKind =
  | 'loose_ends'
  | 'ripple_effects'
  | 'dialogue_voice'
  | 'pacing_tension'
  | 'foreshadowing'
  | 'character_wants'

export const HELPER_KINDS: HelperKind[] = [
  'loose_ends', 'ripple_effects', 'dialogue_voice', 'pacing_tension', 'foreshadowing', 'character_wants',
]

export const HELPER_LABELS: Record<HelperKind, string> = {
  loose_ends: 'Loose ends and open promises',
  ripple_effects: 'Ripple effects of this choice',
  dialogue_voice: 'Dialogue and character voice',
  pacing_tension: 'Pacing and tension',
  foreshadowing: 'Foreshadowing',
  character_wants: 'What does each character want here',
}

export type WhatIfCard = { name: string; summary: string }
