import { PersonPhoto } from "@/features/catalog/person-photo";
import type { RoleCredit } from "@/lib/creator-roles";

interface RolesTableProps {
  title: string;
  rows: RoleCredit[];
}

/** One row for each job, with everyone who did it. */
export function RolesTable({ title, rows }: RolesTableProps) {
  if (rows.length === 0) return null;

  return (
    <section aria-label={title} className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium text-surface-foreground">{title}</h3>
      <dl className="divide-y divide-border/50 border-y border-border/50">
        {rows.map(({ role, names, photoUrl }) => (
          <div
            key={role}
            className="grid grid-cols-[7.5rem_minmax(0,1fr)_auto] items-center gap-3 px-2 py-2.5 even:bg-surface-raised/50"
          >
            <dt className="font-semibold">{role}</dt>
            <dd className="min-w-0 break-words">{names.join(", ")}</dd>
            {photoUrl !== undefined && <PersonPhoto name={names[0] ?? ""} url={photoUrl} />}
          </div>
        ))}
      </dl>
    </section>
  );
}
