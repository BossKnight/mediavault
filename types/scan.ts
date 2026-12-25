import type { MediaType, UnifiedSearchResult } from "@/types/media";

/** A saved barcode whose title hasn't been added yet. */
export interface Scan {
  id: string;
  code: string;
  mediaType: MediaType;
  // Chosen before scanning, or null to go by the product name.
  format: string | null;
  // What the barcode's product is called, for discs and games.
  productName: string | null;
  // The titles it could be. null while it waits to be looked up.
  results: UnifiedSearchResult[] | null;
}
