"use client";

import { useReleasedVolumes } from "@/features/catalog/use-released-volumes";
import { describeRuns } from "@/lib/number-runs";
import type { CatalogEntry } from "@/types/media";

interface MissingVolumesProps {
  mediaItem: CatalogEntry["mediaItem"];
  owned: number[];
}

/** The released volumes of a manga the user doesn't own yet. */
export function MissingVolumes({ mediaItem, owned }: MissingVolumesProps) {
  const released = useReleasedVolumes(mediaItem);
  if (released === undefined) return "Checking...";
  if (!released?.length) return "Couldn't check which volumes are out";
  const missing = released.filter((volume) => !owned.includes(volume));
  if (missing.length === 0) return `None. You have all ${released.length}.`;
  return `${describeRuns(missing)} (${missing.length} of ${released.length})`;
}
