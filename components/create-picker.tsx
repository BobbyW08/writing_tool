"use client";

import Link from "next/link";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// Bobby's requested unified entry point: one "+ Create" button that first asks what to create,
// then hands off to that collection's existing "/new" flow (EntityCreateFlow's name/archetype step,
// then its "Interview me" vs "Fill it in myself" choice -- unchanged, see entity-create-flow.tsx).
const CREATE_OPTIONS: { collection: string; label: string }[] = [
  { collection: "stories", label: "Story" },
  { collection: "characters", label: "Character" },
  { collection: "locations", label: "Location" },
  { collection: "events", label: "Event" },
  { collection: "items", label: "Item" },
  { collection: "lore", label: "Lore" },
  { collection: "factions", label: "Faction" },
  { collection: "cultures", label: "Culture" },
  { collection: "races", label: "Race" },
  { collection: "languages", label: "Language" },
];

export function CreatePicker() {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="block w-full rounded-md border px-3 py-2 text-center text-sm font-semibold text-foreground hover:bg-accent"
        >
          + Create
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-2">
        <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">What do you want to create?</p>
        <div className="flex flex-col gap-0.5">
          {CREATE_OPTIONS.map((o) => (
            <Link
              key={o.collection}
              href={`/${o.collection}/new`}
              onClick={() => setOpen(false)}
              className="rounded px-2 py-1.5 text-sm hover:bg-accent"
            >
              {o.label}
            </Link>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
