import type { CopyFields } from "@/lib/copies";
import type { UnifiedSearchResult } from "@/types/media";

/** What a barcode says about the copy it's on, beyond its title: a manga's volume or a comic's variant cover. */
export function scannedPart({ volumeNumber, variant }: UnifiedSearchResult): Partial<CopyFields> {
  return {
    ...(volumeNumber === undefined ? {} : { volumes: [volumeNumber] }),
    ...(variant && { variantName: variant.name, variantCoverUrl: variant.coverUrl }),
  };
}
