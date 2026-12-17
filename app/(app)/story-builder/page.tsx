import { redirect } from "next/navigation";

// Phase 14 item 5: the canvas is now scoped per story (app/(app)/story-builder/[code]/canvas) --
// there is no more global, shared-across-every-story canvas for this bare route to open. Anything
// that still links here (e.g. the Home page's "Open Story Builder" button) lands on the picker instead.
export default function StoryBuilderIndexPage() {
  redirect("/story-builder/pick");
}
