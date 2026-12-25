import type { MediaType, MetadataSource, UnifiedSearchResult } from "@/types/media";

/** A title in the vault that a scan could be, found by its title rather than its barcode. */
export interface OwnedTitle {
  source: MetadataSource;
  externalId: string;
  // "DVD · Collector's Edition", one for each copy.
  copies: string[];
}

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
  // Which of those are in the vault already.
  owned: OwnedTitle[];
}

/** What came of scanning a barcode: it was saved, was waiting already, or is on a copy in the vault. */
export type ScanOutcome = { scan: Scan; isNew: boolean } | { ownedCopies: string[] };
