import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollectionList } from "@/lib/world/queries";
import { listViewConfigFor } from "@/lib/world/listViews";
import { CollectionTableView, type TableRow } from "@/components/collection-table-view";
import { GapRecommender } from "@/components/gap-recommender";

const WORLD_COLLECTIONS: Record<string, string> = {
  characters: "Characters",
  locations: "Locations",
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
  type Doc = { id: number; code?: string | null; name: string; status?: string | null; unk?: boolean };
  const typedDocs = docs as unknown as Doc[];
  const config = listViewConfigFor(entityType);
  const rows: TableRow[] = typedDocs.map((d) => ({
    id: d.id,
    code: d.code,
    name: d.name,
    [config.statusField]: d.status,
    unk: d.unk ?? false,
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

      <CollectionTableView collection={entityType} rows={rows} config={config} />
    </div>
  );
}
