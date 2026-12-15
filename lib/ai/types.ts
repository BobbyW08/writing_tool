// Shared types for the AI layer (step S4). No imports beyond zod, so this file is safe for both
// server code and plain scripts.

export type AiTask = 'quick_suggestions' | 'deep_suggestions' | 'writing_review' | 'interview'

export const DEFAULT_MODELS: Record<AiTask, string> = {
  quick_suggestions: 'claude-haiku-4-5',
  deep_suggestions: 'claude-sonnet-5',
  // Review writing (hard rule 1's one carve-out) needs to match Bobby's own voice closely, so it
  // defaults to the same model as deep_suggestions rather than the cheap quick-suggestions one.
  writing_review: 'claude-sonnet-5',
  // Step EN5: mapping a free-write onto sheet questions needs the same care as writing review.
  interview: 'claude-sonnet-5',
}

export type ProposalKind = 'field' | 'detail' | 'beat' | 'relationship' | 'arc_role'

// What lib/ai/proposals.ts writes into ai_proposals.proposed_value. The Accept and Reject inbox
// reads `kind` to know which of these shapes to expect.
export type ProposedValue =
  | { kind: 'field'; field: string; value: string }
  | { kind: 'detail'; label: string; value: string }
  | { kind: 'beat'; name: string; summary: string }
  // Step B3: a relative-timing link between two already-known events, found in a story's writing.
  // fromCode is the later event, toCode the earlier one it's offset from (same sense as
  // relationships.offsetYears's own comment). quote is the verbatim phrase it was found in.
  | { kind: 'relationship'; fromCode: string; toCode: string; type: string; offsetYears: number; quote: string }
  // Phase 13 Stage 7: a role tag (setup/pressure/choice/cost/echo/turn) for one event already
  // attached to an arc. eventCode, not an id, matching the relationship kind's pattern above --
  // resolved to an id only on accept, in lib/ai/actions.ts's acceptProposalAction.
  | { kind: 'arc_role'; eventCode: string; eventName: string; role: string; reason: string }
