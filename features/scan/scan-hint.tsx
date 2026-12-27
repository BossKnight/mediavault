import type { MediaType } from "@/types/media";

const HINTS: Partial<Record<MediaType, string>> = {
  BOOK: "On an older paperback, keep the 5 small digits beside the barcode in view. No barcode? Start the camera and choose Read a printed ISBN, or type the number from the copyright page.",
  MANGA:
    "Scan the barcode that starts with 978 or 979. If it won’t scan, start the camera and choose Read a printed ISBN, or type the number.",
};

/** Which number to scan, for the types that have several. */
export function ScanHint({ mediaType }: { mediaType: MediaType }) {
  const hint = HINTS[mediaType];
  return hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null;
}
