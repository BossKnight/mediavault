import { groupByRole } from "@/lib/creator-roles";
import type { Credit } from "@/types/media";

interface CreatorsTableProps {
  creators: Credit[];
  author?: string | null;
}

/** Who did each job on a comic or manga. */
export function CreatorsTable({ creators, author }: CreatorsTableProps) {
  const credited = groupByRole(creators);
  const rows = credited.length === 0 && author ? [{ role: "Author", names: [author] }] : credited;
  if (rows.length === 0) return null;

  return (
    <section aria-label="Creators" className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium text-surface-foreground">Creators</h3>
      <dl className="divide-y divide-border/50 border-y border-border/50">
        {rows.map(({ role, names }) => (
          <div key={role} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 px-2 py-2.5 even:bg-surface-raised/50">
            <dt className="font-semibold">{role}</dt>
            <dd className="min-w-0 break-words">{names.join(", ")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
