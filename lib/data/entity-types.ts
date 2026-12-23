export interface EntityTypeConfig {
  urlSlug: string; // used in routes, e.g. /characters
  dbType: string; // stored in entities.type
  label: string; // singular display label
  pluralLabel: string;
}

export const ENTITY_TYPES: EntityTypeConfig[] = [
  { urlSlug: "characters", dbType: "character", label: "Character", pluralLabel: "Characters" },
  { urlSlug: "locations", dbType: "location", label: "Location", pluralLabel: "Locations" },
  { urlSlug: "items", dbType: "item", label: "Item", pluralLabel: "Items" },
  { urlSlug: "cultures", dbType: "culture", label: "Culture", pluralLabel: "Cultures" },
  { urlSlug: "races", dbType: "race", label: "Race", pluralLabel: "Races" },
  { urlSlug: "languages", dbType: "language", label: "Language", pluralLabel: "Languages" },
  { urlSlug: "artifacts", dbType: "artifact", label: "Artifact", pluralLabel: "Artifacts" },
];

export function entityTypeByDbType(dbType: string): EntityTypeConfig | undefined {
  return ENTITY_TYPES.find((t) => t.dbType === dbType);
}
