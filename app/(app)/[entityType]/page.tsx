import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollectionList, getTagsList } from "@/lib/world/queries";
import { listViewConfigFor } from "@/lib/world/listViews";
import { CollectionTableView, type TableRow } from "@/components/collection-table-view";
import { GapRecommender } from "@/components/gap-recommender";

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

export default async function CollectionListPage({ params }: { params: Promise<{ entityType: string }> }) {
  const { entityType } = await params;
  const label = WORLD_COLLECTIONS[entityType];
  if (!label) notFound();

  const { docs } = await getCollectionList(entityType);
  const allTags = await getTagsList();
  type Doc = { id: number; code?: string | null; name: string; status?: string | null; tagIds?: number[] | null; tags?: { id: number; name: string }[] };
  const typedDocs = docs as unknown as Doc[];
  const config = listViewConfigFor(entityType);
  const rows: TableRow[] = typedDocs.map((d) => ({
    id: d.id,
    code: d.code,
    name: d.name,
    [config.statusField]: d.status,
    tagIds: d.tagIds ?? [],
    tags: d.tags ?? [],
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{label}</h1>
        <Link href={`/${entityType}/new`} className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent">
          + New
        </Link>
      </div>

      <GapRecommender collection={entityType} />

      <CollectionTableView collection={entityType} rows={rows} config={config} allTags={allTags} />
    </div>
  );
}
