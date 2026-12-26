import { RolesTable } from "@/features/catalog/roles-table";
import { CREW_ROLES, groupByRole } from "@/lib/creator-roles";
import type { Credit } from "@/types/media";

/** Who did each job on a movie or TV show. A job several people shared is named in the plural. */
export function CrewTable({ crew }: { crew: Credit[] }) {
  const rows = groupByRole(crew, CREW_ROLES).map(({ role, names, ...photo }) => ({
    role: names.length > 1 ? `${role}s` : role,
    names,
    ...photo,
  }));
  return <RolesTable title="Crew" rows={rows} />;
}
