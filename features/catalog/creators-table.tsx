import { RolesTable } from "@/features/catalog/roles-table";
import { CREATOR_ROLES, groupByRole } from "@/lib/creator-roles";
import type { Credit } from "@/types/media";

interface CreatorsTableProps {
  creators: Credit[];
  author?: string | null;
}

/** Who did each job on a comic or manga. */
export function CreatorsTable({ creators, author }: CreatorsTableProps) {
  const credited = groupByRole(creators, CREATOR_ROLES);
  const rows = credited.length === 0 && author ? [{ role: "Author", names: [author] }] : credited;
  return <RolesTable title="Creators" rows={rows} />;
}
