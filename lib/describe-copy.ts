import { platformName } from "@/types/media";
import type { CopyFields } from "@/lib/copies";
import { describeSeasons } from "@/lib/seasons";
import { describeVolumes } from "@/lib/volumes";

/** "DVD · Collector's Edition · Season 2", from whatever is recorded. */
export function describeCopy({ format, edition, seasons, completeSeries, volumes, variantName, variantLetter }: CopyFields): string {
  const details = [
    format && platformName(format),
    variantLetter && `Variant ${variantLetter}`,
    variantName,
    edition,
    describeSeasons(seasons, completeSeries),
    describeVolumes(volumes),
  ];
  return details.filter(Boolean).join(" · ") || "Format not recorded";
}
