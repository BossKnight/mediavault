import type { ImportItem } from "@/features/import/use-import";
import { barcodeKind, identifiesCopy } from "@/lib/barcode-input";
import { isIsbn } from "@/lib/isbn";
import type { CopyFields } from "@/lib/copies";
import { matchTitle, type TitleMatch } from "@/lib/import/match-title";
import type { ImportRow } from "@/lib/import/parse-list";
import { readProductName } from "@/lib/product-name";
import { scannedPart } from "@/lib/scanned-part";
import type { Scan } from "@/types/scan";

/** A saved scan, with the title it matched once it's looked up. */
export interface ScanItem extends ImportItem {
  scan: Scan;
}

function readRow({ code, mediaType, format, productName, results }: Scan): ImportRow {
  if (mediaType === "MANGA") {
    const volume = results?.[0]?.volumeNumber;
    const volumes = volume === undefined ? [] : [volume];
    const copies = [{ format, edition: null, seasons: [], completeSeries: false, volumes }];
    return { line: 0, title: results?.[0]?.title ?? code, mediaType, year: null, copies, isUnsure: false };
  }
  const product = productName ? readProductName(productName, mediaType) : null;
  const formats = format ? [format] : (product?.formats ?? []);
  const seasons = { seasons: product?.seasons ?? [], completeSeries: product?.completeSeries ?? false };
  const barcode = identifiesCopy(code, mediaType) ? code : null;
  // Several titles share the code when there's more than one, so none of them says which cover it is.
  const part = results?.length === 1 && results[0] ? scannedPart(results[0]) : {};
  const copies: CopyFields[] = formats.map((name) => ({ format: name, edition: null, ...seasons, barcode, ...part }));
  if (copies.length === 0 && (barcode || seasons.completeSeries || seasons.seasons.length > 0)) {
    copies.push({ format: null, edition: null, ...seasons, barcode, ...part });
  }
  return { line: 0, title: product?.title ?? code, mediaType, year: product?.year ?? null, copies, isUnsure: false };
}

function matchScan({ code, mediaType, results }: Scan, row: ImportRow): TitleMatch | null {
  if (!results?.[0]) return null;
  if (barcodeKind(code, mediaType) === "product") {
    const match = matchTitle(row, results);
    // A game's version for the scanned platform is listed ahead of the one whose title fits.
    const hasBetterFit = mediaType === "GAME" && match?.result !== results[0];
    return hasBetterFit ? { result: results[0], isCertain: false } : match;
  }
  // The number itself names a book, a comic or a manga volume, unless several share it. An older
  // paperback's ISBN is worked out from its publisher, so its title needs a look.
  const isWorkedOut = mediaType === "BOOK" && !isIsbn(code);
  return { result: results[0], isCertain: results.length === 1 && !results[0].isAdult && !isWorkedOut };
}

/** What the vault holds of the title a scan matched, when only the title says so. */
export function describeOwnedTitle({ scan, result }: ScanItem): string | null {
  if (result?.ownedEntryId) return "You added this book by title. If it’s the same book, the ISBN is saved to your copy.";
  const owned = scan.owned.find(({ source, externalId }) => source === result?.source && externalId === result.externalId);
  if (!owned) return null;
  const copies = owned.copies.length > 0 ? `: ${owned.copies.join(", ")}` : "";
  return `You have this title${copies}. Matched by title, so it may be a different copy.`;
}

export function toScanItem(scan: Scan): ScanItem {
  const row = readRow(scan);
  const base = { scan, row, results: scan.results ?? [], result: null, outcome: null, error: null };
  if (!scan.results) return { ...base, status: "waiting" };
  const match = matchScan(scan, row);
  if (!match) return { ...base, status: "missing" };
  return { ...base, status: match.isCertain ? "ready" : "check", result: match.result };
}
