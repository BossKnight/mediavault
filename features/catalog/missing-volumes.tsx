import { describeRuns } from "@/lib/number-runs";

interface MissingVolumesProps {
  // `undefined` while looking, `null` when they aren't known.
  released: number[] | null | undefined;
  owned: number[];
}

/** The released volumes of a manga the user doesn't own yet. */
export function MissingVolumes({ released, owned }: MissingVolumesProps) {
  if (released === undefined) return "Checking...";
  if (!released?.length) return "Couldn't check which volumes are out";
  const missing = released.filter((volume) => !owned.includes(volume));
  if (missing.length === 0) return `None. You have all ${released.length}.`;
  return `${describeRuns(missing)} (${missing.length} of ${released.length})`;
}
