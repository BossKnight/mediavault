import type { CopyFields } from "@/lib/copies";

const sameText = (a: string | null, b: string | null) => a?.toLowerCase() === b?.toLowerCase();

const seasonsKnown = (copy: CopyFields) => copy.completeSeries || copy.seasons.length > 0;

/** Whether nothing recorded about two copies rules out their being the same one. */
function couldBeSame(owned: CopyFields, scanned: CopyFields): boolean {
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

/** An owned copy with the scan's barcode, and whatever else the scan knows that the copy doesn't say. */
function fillFromScan(owned: CopyFields, scanned: CopyFields): CopyFields {
  // The scan is deleted once it's added, so a detail left out here is lost. What the user recorded always wins.
  // Seasons and "complete series" describe one thing, so both come from the same side.
  const { seasons, completeSeries } = seasonsKnown(owned) ? owned : scanned;
  // A variant's picture belongs to its name, so these also stay together.
  const { variantName, variantCoverUrl } = owned.variantName ? owned : scanned;
  return {
    ...owned,
    format: owned.format ?? scanned.format,
    edition: owned.edition ?? scanned.edition,
    seasons,
    completeSeries,
    barcode: scanned.barcode,
    ...(variantName && { variantName, variantCoverUrl }),
  };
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
      const filled = fillFromScan(match, scan);
      copies = copies.map((copy) => (copy === match ? filled : copy));
      continue;
    }
    // Without a format, it could be any of several copies here.
    const isAmbiguous = !scan.format && copies.some((copy) => couldBeSame(copy, scan));
    if (!isAmbiguous) copies.push(scan);
  }
  return copies;
}
