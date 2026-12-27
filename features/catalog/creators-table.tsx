import { RolesTable } from "@/features/catalog/roles-table";
import { creatorRows } from "@/lib/creator-roles";
import type { CreatorCorrections, Credit } from "@/types/media";

interface CreatorsTableProps {
  creators: Credit[];
  author?: string | null;
  corrections?: CreatorCorrections;
}

/** Who did each job on a comic or manga. */
export function CreatorsTable({ creators, author, corrections }: CreatorsTableProps) {
  return <RolesTable title="Creators" rows={creatorRows(creators, author, corrections)} />;
}
