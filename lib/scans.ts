import { Prisma, type ScannedBarcode } from "@prisma/client";
import { barcodeKind } from "@/lib/barcode-input";
import { searchByProductName, searchByIsbn, searchComicByCode, searchMangaByCode } from "@/lib/barcode-lookup";
import { lookupUpc } from "@/lib/external-apis/upcitemdb";
import { withBooksAddedByTitle } from "@/lib/books-added-by-title";
import { copiesWithBarcode, findOwnedTitles } from "@/lib/owned-copies";
import { prisma } from "@/lib/prisma";
import type { UnifiedSearchResult } from "@/types/media";
import type { Scan, ScanOutcome } from "@/types/scan";

/** Most scans one user can have waiting, so the page listing them stays usable. */
export const MAX_SCANS = 3000;
// Enough to choose from; the review can search for others.
const MAX_STORED_RESULTS = 5;

// Only lookUpScan writes this column.
const storedResults = ({ results }: ScannedBarcode) => results as unknown as UnifiedSearchResult[] | null;

/** Scans as the page shows them, each with the titles it could be that are in the vault already. */
async function toScans(rows: ScannedBarcode[], userId: string): Promise<Scan[]> {
  const [ownedTitles, foundResults] = await Promise.all([
    findOwnedTitles(userId, rows.flatMap((row) => storedResults(row) ?? [])),
    withBooksAddedByTitle(userId, rows.map(storedResults)),
  ]);
  return rows.map((row, index) => {
    const { id, code, mediaType, format, productName } = row;
    const results = foundResults[index] ?? null;
    const owned = ownedTitles.filter(
      (title) =>
        title.mediaType === mediaType &&
        results?.some(({ source, externalId }) => source === title.source && externalId === title.externalId),
    );
    return { id, code, mediaType, format, productName, results, owned };
  });
}

export async function toScan(row: ScannedBarcode): Promise<Scan> {
  const [scan] = await toScans([row], row.userId);
  return scan!;
}

/** The user's scans, oldest first, which is the order they're looked up in. */
export async function listScans(userId: string): Promise<Scan[]> {
  const rows = await prisma.scannedBarcode.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return toScans(rows, userId);
}

/**
 * Saves a scan, unless the same barcode is on a copy in the vault or already
 * waiting. Null when the user has too many waiting.
 */
export async function saveScan(
  userId: string,
  scan: Pick<Scan, "code" | "mediaType" | "format">,
): Promise<ScanOutcome | null> {
  const ownedCopies = await copiesWithBarcode(userId, scan.code);
  if (ownedCopies.length > 0) return { ownedCopies };

  const key = { userId, mediaType: scan.mediaType, code: scan.code };
  const existing = await prisma.scannedBarcode.findUnique({ where: { userId_mediaType_code: key } });
  if (existing) return { scan: await toScan(existing), isNew: false };
  if ((await prisma.scannedBarcode.count({ where: { userId } })) >= MAX_SCANS) return null;

  // An upsert, since a retry can arrive while the first request is still saving.
  const saved = await prisma.scannedBarcode.upsert({
    where: { userId_mediaType_code: key },
    create: { ...key, format: scan.format },
    update: {},
  });
  return { scan: await toScan(saved), isNew: true };
}

async function searchForProduct({ id, code, mediaType, format, productName }: Scan): Promise<UnifiedSearchResult[]> {
  const name = productName ?? (await lookupUpc(code));
  if (!name) return [];
  if (!productName) await prisma.scannedBarcode.updateMany({ where: { id }, data: { productName: name } });
  return searchByProductName(name, mediaType, format);
}

async function findTitles(scan: Scan): Promise<UnifiedSearchResult[]> {
  switch (barcodeKind(scan.code, scan.mediaType)) {
    case "isbn":
      return searchByIsbn(scan.code, scan.mediaType);
    case "comic":
      return scan.mediaType === "MANGA" ? searchMangaByCode(scan.code) : searchComicByCode(scan.code);
    case "product":
      return searchForProduct(scan);
  }
}

/** Finds the titles a scan could be, and keeps them. Null when the scan was removed meanwhile. */
export async function lookUpScan(scan: Scan): Promise<Scan | null> {
  const found = await findTitles(scan);
  // Descriptions are most of a result's size, and adding a title fetches them again.
  const results = found.slice(0, MAX_STORED_RESULTS).map((result) => ({ ...result, overview: null }));
  await prisma.scannedBarcode.updateMany({
    where: { id: scan.id },
    data: { results: results as unknown as Prisma.InputJsonValue },
  });
  const updated = await prisma.scannedBarcode.findUnique({ where: { id: scan.id } });
  return updated && toScan(updated);
}
