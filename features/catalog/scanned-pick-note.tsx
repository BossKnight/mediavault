import { isIsbn } from "@/lib/isbn";
import type { UnifiedSearchResult } from "@/types/media";

interface ScannedPickNoteProps {
  selected: UnifiedSearchResult;
  scannedCode: string;
}

/** What to check before adding a scanned title, when its barcode doesn't say everything. */
export function ScannedPickNote({ selected, scannedCode }: ScannedPickNoteProps) {
  let note = "";
  if (selected.mediaType === "BOOK" && !isIsbn(scannedCode)) {
    note = "Is this your book? Older barcodes don't carry the full ISBN, so check the title before you add it.";
  } else if (selected.mediaType === "MANGA" && selected.volumeNumber === undefined) {
    note = "Which volume is it? The barcode only led to the series, so choose the volume below.";
  }
  return note && <p className="mb-4 text-sm text-surface-foreground">{note}</p>;
}
