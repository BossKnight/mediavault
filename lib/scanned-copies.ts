import type { CopyFields } from "@/lib/copies";

const sameText = (a: string | null, b: string | null) => a?.toLowerCase() === b?.toLowerCase();

/** Whether nothing recorded about two copies rules out their being the same one. */
function couldBeSame(owned: CopyFields, scanned: CopyFields): boolean {
  const seasonsKnown = (copy: CopyFields) => copy.completeSeries || copy.seasons.length > 0;
  const seasonsOf = ({ completeSeries, seasons }: CopyFields) => (completeSeries ? "all" : seasons.join());
  const sameSeasons = !seasonsKnown(owned) || !seasonsKnown(scanned) || seasonsOf(owned) === seasonsOf(scanned);
  const sameFormat = !owned.format || !scanned.format || sameText(owned.format, scanned.format);
  const sameVariant = !owned.variantName || !scanned.variantName || sameText(owned.variantName, scanned.variantName);
  return !owned.barcode && sameFormat && sameSeasons && sameVariant;
}

/** The owned copy a scan is most likely of, or undefined when it's new or there's no telling. */
function likelyCopy(owned: CopyFields[], scanned: CopyFields): CopyFields | undefined {
  const candidates = owned.filter((copy) => couldBeSame(copy, scanned));
  const sameFormat = candidates.filter((copy) => sameText(copy.format, scanned.format));
  const closest = sameFormat.length > 0 ? sameFormat : candidates;
  if (closest.length === 1) return closest[0];
  if (!scanned.format) return undefined;
  return closest.find((copy) => sameText(copy.edition, scanned.edition));
}

/**
 * An entry's copies after scanning some of them. Copies that came from a list
 * have no barcode, so a scan fills in the one it matches instead of adding a
 * second. A scan that matches none is added.
 */
export function placeScannedCopies(owned: CopyFields[], scanned: CopyFields[]): CopyFields[] {
  const knownBarcodes = new Set(owned.map(({ barcode }) => barcode));
  let copies = [...owned];
  for (const scan of scanned) {
    if (scan.barcode && knownBarcodes.has(scan.barcode)) continue;
    const match = likelyCopy(copies, scan);
    if (match) {
      const { variantName, variantCoverUrl } = match.variantName ? match : scan;
      const variant = variantName ? { variantName, variantCoverUrl } : {};
      const filled = { ...match, format: match.format ?? scan.format, barcode: scan.barcode, ...variant };
      copies = copies.map((copy) => (copy === match ? filled : copy));
      continue;
    }
    // Without a format, it could be any of several copies here.
    const isAmbiguous = !scan.format && copies.some((copy) => couldBeSame(copy, scan));
    if (!isAmbiguous) copies.push(scan);
  }
  return copies;
}
