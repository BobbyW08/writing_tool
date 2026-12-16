// Single source of truth for "what read page does this code link to." Most collections are
// `/${collection}/${code}`; a few have no read page of their own and point elsewhere instead.
// Used by every view that turns a Node into a link (code-text, what-links-here, node map,
// relationship view) so they never drift from each other.

const COLLECTION_HREF: Record<string, (code: string, parentCode?: string | null) => string> = {
  events: (code) => `/events/${code}`,
  stories: (code) => `/stories/${code}`,
  writing: (code) => `/write/${code}`,
  eras: (code) => `/timeline?era=${code}`, // eras have no read page; they live on the timeline
  maps: (code) => `/maps/${code}`,
  'map-pins': (code) => `/pins/${code}`, // pins have no read page of their own; redirects into their map
  // beats have no read page of their own either; they live on their story's beats board.
  // A loose beat (not yet dragged into a story, parentCode null) has nowhere to go but the
  // Story Builder canvas -- see lib/world/queries.ts's resolveParent() for how parentCode
  // is resolved from beats.storyId.
  beats: (code, parentCode) => (parentCode ? `/stories/${parentCode}/beats#${code}` : `/story-builder`),
}

export function hrefForNode(collection: string, code: string, parentCode?: string | null): string {
  return COLLECTION_HREF[collection]?.(code, parentCode) ?? `/${collection}/${code}`
}
