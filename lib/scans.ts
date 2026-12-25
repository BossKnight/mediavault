import { Prisma, type ScannedBarcode } from "@prisma/client";
import { barcodeKind } from "@/lib/barcode-input";
import { searchByProductName, searchComicByCode, searchComicByIsbn } from "@/lib/barcode-lookup";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";
import { lookupUpc } from "@/lib/external-apis/upcitemdb";
import { prisma } from "@/lib/prisma";
import type { UnifiedSearchResult } from "@/types/media";
import type { Scan } from "@/types/scan";

/** Most scans one user can have waiting, so the page listing them stays usable. */
export const MAX_SCANS = 3000;
// Enough to choose from; the review can search for others.
const MAX_STORED_RESULTS = 5;

export function toScan({ id, code, mediaType, format, productName, results }: ScannedBarcode): Scan {
  // Only lookUpScan writes this column.
  return { id, code, mediaType, format, productName, results: results as unknown as UnifiedSearchResult[] | null };
}

/** The user's scans, oldest first, which is the order they're looked up in. */
export async function listScans(userId: string): Promise<Scan[]> {
  const rows = await prisma.scannedBarcode.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map(toScan);
}

/** Saves a scan, or finds it when the same barcode is already waiting. Null when the user has too many. */
export async function saveScan(
  userId: string,
  scan: Pick<Scan, "code" | "mediaType" | "format">,
): Promise<{ scan: Scan; isNew: boolean } | null> {
  const key = { userId, mediaType: scan.mediaType, code: scan.code };
  const existing = await prisma.scannedBarcode.findUnique({ where: { userId_mediaType_code: key } });
  if (existing) return { scan: toScan(existing), isNew: false };
  if ((await prisma.scannedBarcode.count({ where: { userId } })) >= MAX_SCANS) return null;

  // An upsert, since a retry can arrive while the first request is still saving.
  const saved = await prisma.scannedBarcode.upsert({
    where: { userId_mediaType_code: key },
    create: { ...key, format: scan.format },
    update: {},
  });
  return { scan: toScan(saved), isNew: true };
}

async function searchForProduct({ id, code, mediaType, productName }: Scan): Promise<UnifiedSearchResult[]> {
  const name = productName ?? (await lookupUpc(code));
  if (!name) return [];
  if (!productName) await prisma.scannedBarcode.updateMany({ where: { id }, data: { productName: name } });
  return searchByProductName(name, mediaType);
}

async function findTitles(scan: Scan): Promise<UnifiedSearchResult[]> {
  switch (barcodeKind(scan.code, scan.mediaType)) {
    case "isbn": {
      if (scan.mediaType === "COMIC") return searchComicByIsbn(scan.code);
      const book = await lookupIsbn(scan.code);
      return book ? [book] : [];
    }
    case "comic":
      return searchComicByCode(scan.code);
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
