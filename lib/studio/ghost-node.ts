// Inline ghost text for predictive word completion (Phase 12). A plain TextNode, same
// decorator-free sibling pattern MentionNode uses -- muted, non-selectable, atomic, and always
// replaced wholesale rather than mutated (lib/studio/predict-index.ts picks what to show; this
// node only renders it). Never saved: GHOST_TRANSFORMER below keeps it out of exported Markdown.

import {
  type EditorConfig,
  TextNode,
  type SerializedTextNode,
} from 'lexical'
import type { TextMatchTransformer } from '@lexical/markdown'

export class GhostTextNode extends TextNode {
  static getType() { return 'ghost-text' as const }

  static clone(node: GhostTextNode): GhostTextNode {
    return new GhostTextNode(node.__text, node.__key)
  }

  createDOM(config: EditorConfig): HTMLElement {
    const dom = super.createDOM(config)
    dom.classList.add('writing-ghost')
    dom.contentEditable = 'false'
    return dom
  }

  exportJSON(): SerializedTextNode {
    return { ...super.exportJSON(), type: 'ghost-text' }
  }

  // Ghost text is never saved (GHOST_TRANSFORMER keeps it out of exported Markdown, and nothing
  // else persists editor-state JSON), so this only runs on some exotic internal Lexical path --
  // drop the text rather than resurrect a stale suggestion.
  static importJSON(): GhostTextNode {
    return new GhostTextNode('')
  }

  isToken(): boolean { return true }
  isSelectable(): boolean { return false }
}

export function $createGhostTextNode(text: string): GhostTextNode {
  return new GhostTextNode(text).setMode('token')
}

export function $isGhostTextNode(node: unknown): node is GhostTextNode {
  return node instanceof GhostTextNode
}

// Keeps ghost text out of saved Markdown. @lexical/markdown's own export walk pushes an empty
// string returned from a transformer's `export()` as-is (`result != null` is true for ''),
// skipping the plain-text fallback -- confirmed against
// node_modules/@lexical/markdown/dist/LexicalMarkdown.dev.mjs's $exportChildren/$exportTopLevelElements.
// `regExp` is required by the transformer type but never meant to match: ghost text is removed
// before every save, so there is never saved Markdown to import it back from.
const NEVER_MATCH = /\u0000ghost-text-never-imported\u0000/

export const GHOST_TRANSFORMER: TextMatchTransformer = {
  dependencies: [GhostTextNode],
  export: (node) => ($isGhostTextNode(node) ? '' : null),
  regExp: NEVER_MATCH,
  type: 'text-match',
}
