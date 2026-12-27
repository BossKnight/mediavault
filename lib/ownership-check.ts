import { withoutEanZero } from "@/lib/barcode-input";
import { comparableTitle } from "@/lib/comparable-title";
import { copiesSummary } from "@/lib/copies";
import { describeCopy } from "@/lib/describe-copy";
import { type FoundBarcode, findBarcode } from "@/lib/find-barcode";
import { matchTitle } from "@/lib/import/match-title";
import { isIsbn } from "@/lib/isbn";
import { copiesWithBarcode } from "@/lib/owned-copies";
import { type ProductDetails, readProductName } from "@/lib/product-name";
import { type SavedMatch, type WantedTitle, findSavedMatches } from "@/lib/saved-titles";
import { describeSeasons } from "@/lib/seasons";
import { describeVolumes, ownedVolumes } from "@/lib/volumes";
import { type CatalogEntry, type MediaType, type UnifiedSearchResult, getDisplayTitle } from "@/types/media";
import type { OwnershipAnswer } from "@/types/scan";

// Titles to compare with when none has the product's own name.
const MAX_GUESSES = 3;

interface Candidates {
  titles: WantedTitle[];
  // Whether the barcode surely names the first one.
  isCertain: boolean;
  product: ProductDetails | null;
}

const withYear = (title: string, date: string | null) => (date ? `${title} (${date.slice(0, 4)})` : title);

function productCandidates(productName: string, mediaType: MediaType, { results, game }: FoundBarcode): Candidates {
  const product = readProductName(productName, mediaType);
  const { year } = product;
  const row = { line: 0, title: product.title, mediaType, year, copies: [], isUnsure: false };
  const match = matchTitle(row, results);
  const isCertain = game ? game.isCertain : Boolean(match?.isCertain);
  if (match && isCertain) return { titles: [match.result], isCertain, product };

  const names = [product.title, game?.title ?? product.title].map(comparableTitle);
  const sameTitle = results.filter(({ title }) => names.includes(comparableTitle(title)));
  // The shop's own name comes along for titles no catalog has, such as those added by hand.
  const named: WantedTitle = { mediaType, title: product.title, releaseDate: year ? `${year}-01-01` : null, creator: null };
  return { titles: [...(sameTitle.length > 0 ? sameTitle : results.slice(0, MAX_GUESSES)), named], isCertain, product };
}

function readCandidates(code: string, mediaType: MediaType, found: FoundBarcode): Candidates {
  if (found.productName) return productCandidates(found.productName, mediaType, found);
  // An older paperback's ISBN is worked out from its publisher, so its title needs a look.
  const isWorkedOut = mediaType === "BOOK" && !isIsbn(code);
  return { titles: found.results, isCertain: found.results.length === 1 && !isWorkedOut, product: null };
}

/** The scanned volume or season when the entry doesn't have it, or null when it does or nobody can tell. */
function findMissingPart(entry: CatalogEntry, scanned: UnifiedSearchResult | undefined, product: ProductDetails | null) {
  if (entry.mediaItem.mediaType === "MANGA") {
    const volume = scanned?.volumeNumber;
    return volume === undefined || ownedVolumes(entry.copies).includes(volume) ? null : describeVolumes([volume]);
  }
  if (entry.mediaItem.mediaType !== "TV" || !product) return null;
  const { ownedSeasons, completeSeries } = copiesSummary(entry.copies);
  if (completeSeries || ownedSeasons.length === 0) return null;
  if (product.completeSeries) return describeSeasons([], true);
  const missing = product.seasons.filter((season) => !ownedSeasons.includes(season));
  return missing.length > 0 ? describeSeasons(missing) : null;
}

const describeEntry = (entry: CatalogEntry) => ({
  title: withYear(getDisplayTitle(entry), entry.mediaItem.releaseDate),
  copies: entry.copies.map(describeCopy),
});

/** Compares what a barcode could be with what the user has. */
function decide(candidates: Candidates, results: UnifiedSearchResult[], matches: SavedMatch[]): OwnershipAnswer {
  const { titles, isCertain, product } = candidates;
  const [first] = titles;
  if (!first) return { verdict: "unknown", scanned: null, titles: [], wanted: [] };

  const unique = [...new Map(matches.map((match) => [match.entry.id, match])).values()];
  const owned = unique.filter(({ entry }) => entry.ownership === "OWNED");
  const answer = {
    scanned: withYear(product && !isCertain ? product.title : first.title, product && !isCertain ? null : first.releaseDate),
    titles: owned.map(({ entry }) => describeEntry(entry)),
    wanted: unique.filter(({ entry }) => entry.ownership === "WISHLIST").map(({ entry }) => getDisplayTitle(entry)),
  };
  const [best] = owned;
  if (!best) return { verdict: "missing", ...answer };

  const isVolumeUnknown = first.mediaType === "MANGA" && results[0]?.volumeNumber === undefined;
  if (!isCertain || isVolumeUnknown || best.closeness === "similar") return { verdict: "maybe", ...answer };
  const missingPart = owned.length === 1 ? findMissingPart(best.entry, results[0], product) : null;
  return missingPart ? { verdict: "part", missingPart, ...answer } : { verdict: "owned", ...answer };
}

/**
 * Says whether the user owns what a barcode is on, without saving anything. A barcode kept
 * on a copy answers at once. Most copies have none, so the rest are compared by title.
 */
export async function checkOwnership(userId: string, code: string, mediaType: MediaType): Promise<OwnershipAnswer> {
  const copies = await copiesWithBarcode(userId, withoutEanZero(code));
  if (copies.length > 0) {
    return { verdict: "owned", scanned: null, titles: copies.map((title) => ({ title, copies: [] })), wanted: [] };
  }
  const found = await findBarcode(userId, code, mediaType);
  const candidates = readCandidates(code, mediaType, found);
  const matches = await findSavedMatches(userId, candidates.titles);
  return decide(candidates, found.results, matches.flat());
}
