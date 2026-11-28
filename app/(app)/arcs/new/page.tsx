import Link from "next/link";
import { NewEntityForm } from "@/components/new-entity-form";
import { COLLECTION_FIELDS } from "@/lib/world/fields";

export default async function NewArcPage({
  searchParams,
}: {
  searchParams: Promise<{ scale?: string; parentId?: string }>;
}) {
  const { scale, parentId } = await searchParams;
  const initialValues: Record<string, unknown> = {};
  if (scale) initialValues.scale = scale;
  if (parentId) initialValues.parentId = Number(parentId);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/arcs" className="text-sm text-muted-foreground hover:underline">
          Arcs
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">New {scale ?? "arc"}</h1>
      </div>
      <NewEntityForm
        collection="arcs"
        fields={COLLECTION_FIELDS.arcs ?? []}
        redirectBase="/arcs"
        initialValues={initialValues}
      />
    </div>
  );
}
