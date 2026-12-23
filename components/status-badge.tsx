import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Canon is binary, nothing in between (hard rule 4, rewritten 2026-12-23).
export function StatusBadge({ canon, className }: { canon: boolean; className?: string }) {
  return (
    <Badge variant={canon ? "default" : "outline"} className={cn(!canon && "border-amber-500 text-amber-700 dark:text-amber-400", className)}>
      {canon ? "Canon" : "Non-canon"}
    </Badge>
  );
}
